# SlipBook บน VPS เดียวกับ Keelek และ KruHub

คำสั่งนี้สำหรับ Ubuntu/Debian ที่มี Docker Compose v2 ขึ้นไป, Git, OpenSSL, curl, iproute2, gzip, Nginx บนโฮสต์ที่ใช้ sites-enabled และ Certbot พร้อมปลั๊กอิน nginx อยู่แล้ว ใช้ผู้ใช้ SSH ที่รัน Docker ได้และมี sudo สำหรับตั้งเว็บ ใช้ผู้ใช้เดิมในการอัปเดตเสมอ

## 1. ตรวจเครื่องและ DNS ก่อนติดตั้ง

```sh
docker ps -a --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
docker compose version
sudo ss -ltnp 'sport = :8087'
free -h
df -h /
sudo nginx -t
sudo nginx -T 2>/dev/null | grep -E 'server_name|sites-enabled|proxy_pass'
sudo certbot plugins
curl -IsS https://keelek.kuayrai.com/ | head -1
curl -IsS https://kruhub.twiniiz.com/ | head -1
```

จดสถานะเดิมไว้ ตรวจว่าพอร์ต 8087 ว่าง เว็บเดิมทำงาน มี RAM และพื้นที่พอสำหรับ build และสำหรับ MySQL เพิ่มถ้าต้องสร้างใหม่ ถ้า Nginx อยู่ใน Docker หรือใช้ reverse proxy ตัวอื่น ให้หยุดก่อนรัน site.sh เพราะ 127.0.0.1 ในคอนเทนเนอร์ไม่ใช่โฮสต์

ใน DNS ของ twiniiz.com เพิ่ม A ชื่อ slipbook ชี้ IPv4 สาธารณะของ VPS, TTL Auto ถ้าใช้ Cloudflare เลือก DNS only ระหว่างตั้งค่า ไม่เปลี่ยน A ของ @, kruhub, nameserver หรือ DNS ของ kuayrai.com ตรวจว่าไม่มี AAAA ที่ชี้ผิดและพอร์ต 80, 443 เข้าถึงได้จากอินเทอร์เน็ต ไม่ต้องเปิด 8087 หรือ 3306

```sh
getent ahostsv4 slipbook.twiniiz.com
```

## 2. Clone ครั้งแรกหลังมีโค้ดบน main

```sh
sudo mkdir -p /opt
cd /opt
sudo mkdir slipbook && sudo chown "$(id -u):$(id -g)" slipbook
git clone --branch main https://github.com/athanhomemail/slipbook.git /opt/slipbook
cd /opt/slipbook
```

ถ้ามี /opt/slipbook แล้วตรวจของเดิมก่อน อย่าเขียนทับ ถ้า repo เป็น private ให้ตั้ง GitHub deploy key แบบอ่านอย่างเดียว แล้วเปลี่ยน URL ในคำสั่ง clone เป็น git@github.com:athanhomemail/slipbook.git เพื่อใช้ git pull ต่อได้ ห้ามใส่ token ลง URL

## 3. ติดตั้งครั้งเดียว เลือกเพียงหนึ่งกรณี

- มี mysql-twiniiz ทำงานแล้วและเป็น MySQL 8 ที่มี MYSQL_ROOT_PASSWORD ในคอนเทนเนอร์ ใช้ `sh deploy/scripts/deploy.sh`
- ถ้ามีแค่ mysql-kuayrai หรือไม่มี mysql-twiniiz ทั้งใน docker ps -a และไม่มี volume slipbook-mysql-data ให้ใช้ `sh deploy/scripts/deploy.sh --create-mysql` เพื่อสร้าง MySQL 8.4 ใหม่ชื่อ mysql-twiniiz บน network slipbook-database พร้อม volume slipbook-mysql-data โดยไม่เปิดพอร์ต MySQL ออกมาบน VPS
- ถ้ามี mysql-twiniiz ที่หยุดทำงานอยู่ ให้ตรวจเจ้าของและสาเหตุก่อน ห้ามสร้างใหม่ทับของเดิม

สคริปต์ตรวจพอร์ตและ Compose project สร้าง deploy/.env ด้วยรหัสสุ่ม สร้างฐาน slipbook และผู้ใช้ slipbook ที่มีสิทธิ์เฉพาะฐานนี้ เพิ่ม network สำหรับเชื่อมแอป ไม่แตะ mysql-kuayrai แอปสร้างตาราง entries และ shop_settings อัตโนมัติ ไม่มีการใส่ข้อมูลเดโมในฐานจริง ถ้าเคยมีฐานหรือบัญชีชื่อนี้แต่รหัสไม่ตรง สคริปต์จะหยุด

```sh
curl -fsS http://127.0.0.1:8087/api/health
sh deploy/scripts/compose.sh ps
docker exec mysql-twiniiz sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot slipbook -e "SHOW TABLES"'
```

เก็บ deploy/.env และ deploy/.mysql.env (กรณีสร้าง MySQL ใหม่) แยกอย่างปลอดภัย ไฟล์เหล่านี้ไม่อยู่ใน Git อย่าลบหรือสร้างใหม่เมื่ออัปเดต ถ้าต้องการเปลี่ยนรหัสเจ้าของ ตั้ง OWNER_PASSWORD แบบสุ่มอย่างน้อย 12 ตัว เช่นใช้ openssl rand -hex 16 แล้วรัน update.sh การเปลี่ยน DB_PASSWORD ในไฟล์อย่างเดียวไม่เปลี่ยนรหัส MySQL

## 4. เปิด HTTPS ครั้งแรกหลัง DNS ตรง

```sh
cd /opt/slipbook
sudo sh deploy/scripts/site.sh
```

สคริปต์สร้างไฟล์ใหม่สำหรับ slipbook.twiniiz.com เท่านั้น ตรวจ nginx -t ก่อน reload และขอใบรับรองเฉพาะชื่อนี้ ตอบคำถาม Certbot ใน Terminal ถ้าขอใบรับรองไม่ผ่าน ให้ตรวจ DNS, IPv6, firewall และแก้ปัญหาก่อนรันเฉพาะ `sudo certbot --nginx --cert-name slipbook.twiniiz.com -d slipbook.twiniiz.com --redirect` โดยไม่ลงแอปใหม่

```sh
curl -fsS https://slipbook.twiniiz.com/api/health
curl -IsS https://keelek.kuayrai.com/ | head -1
curl -IsS https://kruhub.twiniiz.com/ | head -1
grep '^OWNER_PASSWORD=' deploy/.env
```

เปิด https://slipbook.twiniiz.com ใส่รหัสเจ้าของในหน้าล็อกอิน ไม่ต้องใช้ username ดูรหัสในเทอร์มินัลส่วนตัวเท่านั้น ระบบใช้ secure cookie และให้เข้าสู่ระบบใหม่หลังรีสตาร์ตหรือครบ 7 วัน

## 5. อัปเดตครั้งต่อไป

หลัง push โค้ดจากเครื่องพัฒนาขึ้น main แล้ว รันบน VPS เพียงคำสั่งเดียว

```sh
cd /opt/slipbook && sh deploy/scripts/update.sh
```

สำรองเฉพาะ slipbook พร้อมสลิปก่อน git pull --ff-only จาก origin main จากนั้น build และ up เฉพาะ app ใน Compose project slipbook พร้อมตรวจ health โดยไม่รัน init-db หรือ site ซ้ำ SlipBook อาจหยุดชั่วคราวช่วงแทนที่คอนเทนเนอร์ ถ้า build ล้มเหลว ยังไม่สั่งแทนที่ตัวเดิม ถ้า health ไม่ผ่านหลังแทนที่ ระบบไม่ rollback เอง ให้ตรวจ log

```sh
sh deploy/scripts/compose.sh logs --tail=100 app
sh deploy/scripts/backup.sh
```

แนะนำตั้ง cron สำรองทุกวัน เช่น `30 22 * * * cd /opt/slipbook && sh deploy/scripts/backup.sh` ตามเวลา VPS เก็บสำเนาเข้ารหัสนอก VPS ตรวจพื้นที่ว่างและทดสอบกู้คืนในฐานแยก ไฟล์ backups ไม่ถูกลบอัตโนมัติ

หากต้องหยุดเฉพาะ SlipBook ใช้ `sh deploy/scripts/compose.sh stop app` ห้ามใช้ docker system prune, down -v หรือรีสตาร์ต Docker ทั้งเครื่องในการอัปเดต
