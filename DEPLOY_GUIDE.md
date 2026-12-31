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
# ตรวจเฉพาะเมื่อเปิดใช้งาน KruHub
# curl -IsS https://kruhub.twiniiz.com/ | head -1
```

จดสถานะเดิมไว้ ตรวจว่าพอร์ต 8087 ว่าง เว็บเดิมทำงาน มี RAM และพื้นที่พอสำหรับ build และสำหรับ MySQL เพิ่มถ้าต้องสร้างใหม่ ถ้า Nginx อยู่ใน Docker หรือใช้ reverse proxy ตัวอื่น ให้หยุดก่อนรัน site.sh เพราะ 127.0.0.1 ในคอนเทนเนอร์ไม่ใช่โฮสต์

ใน DNS ของ twiniiz.com เพิ่ม A ชื่อ slipbook ชี้ IPv4 สาธารณะของ VPS, TTL Auto ถ้าใช้ Cloudflare เลือก DNS only ระหว่างตั้งค่า ไม่เปลี่ยน A ของ @, kruhub, nameserver หรือ DNS ของ kuayrai.com ตรวจว่าไม่มี AAAA ที่ชี้ผิดและพอร์ต 80, 443 เข้าถึงได้จากอินเทอร์เน็ต ไม่ต้องเปิด 8087 หรือ 3306

```sh
getent ahostsv4 slipbook.twiniiz.com
```

## 2. Clone ครั้งแรกหลังมีโค้ดบน main

```sh
sudo mkdir -p /srv/apps
cd /srv/apps
sudo mkdir slipbook && sudo chown "$(id -u):$(id -g)" slipbook
git clone --branch main https://github.com/athanhomemail/slipbook.git /srv/apps/slipbook
cd /srv/apps/slipbook
```

ถ้ามี /srv/apps/slipbook แล้วตรวจของเดิมก่อน อย่าเขียนทับ ถ้า repo เป็น private ให้ตั้ง GitHub deploy key แบบอ่านอย่างเดียว แล้วเปลี่ยน URL ในคำสั่ง clone เป็น git@github.com:athanhomemail/slipbook.git เพื่อใช้ git pull ต่อได้ ห้ามใส่ token ลง URL

## 3. ติดตั้งครั้งแรก

VPS ใช้ Compose project ชื่อ slipbook มี MySQL 8.4 ใน slipbook-db-1 และเว็บพร้อม API ใน slipbook-app-1 ใช้ volume slipbook_mysql-data และ network ภายใน slipbook_database แยกจาก KruHub และ Keelek ไม่เปิดพอร์ต MySQL บนโฮสต์ ส่วน mysql-twiniiz และ init-db.sh ใช้สำหรับพัฒนาในเครื่องเท่านั้น

หาก clone ไว้ก่อนเปลี่ยนระบบฐานข้อมูลและยังไม่เคยติดตั้ง ให้ดึง main ล่าสุดก่อน หากเคยใส่ข้อมูลใน MySQL ภายนอกแล้ว ให้สำรองและวางแผนย้ายข้อมูลก่อน สคริปต์ไม่คัดลอกข้อมูลเดิมอัตโนมัติ

```sh
cd /srv/apps/slipbook
git pull --ff-only origin main
sh deploy/scripts/deploy.sh
```

สคริปต์ตรวจพอร์ตและชื่อโครงการ สร้าง deploy/.env ด้วยรหัสสุ่ม จากนั้น build แอปก่อนเริ่ม MySQL เมื่อเริ่มครั้งแรก MySQL สร้างฐานและผู้ใช้ slipbook แอปเริ่มเมื่อเชื่อมฐานได้แล้วและสร้างตาราง entries กับ shop_settings เอง

```sh
sh deploy/scripts/compose.sh ps
sh deploy/scripts/compose.sh exec -T db sh -ec 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -uslipbook slipbook -e "SHOW TABLES"'
curl -fsS http://127.0.0.1:8087/api/health
docker stats --no-stream
free -h
```

เก็บ deploy/.env แยกอย่างปลอดภัย ไฟล์นี้ไม่อยู่ใน Git อย่าลบหรือสร้างใหม่เมื่ออัปเดต ถ้าต้องการเปลี่ยนรหัสเจ้าของ อัปเดตระบบให้เป็นรุ่นล่าสุดก่อน แล้วแก้เฉพาะ OWNER_PASSWORD ใน deploy/.env (ขั้นต่ำ 6 ตัวอักษร แนะนำให้ใช้รหัสยาวและไม่ซ้ำกับที่อื่น) จากนั้นรัน `sh deploy/scripts/compose.sh up -d --no-build --no-deps --wait app` และเข้าสู่ระบบอีกครั้ง การเปลี่ยน DB_PASSWORD หรือ MYSQL_ROOT_PASSWORD ในไฟล์อย่างเดียวไม่เปลี่ยนรหัส MySQL

## 4. เปิด HTTPS ครั้งแรกหลัง DNS ตรง

```sh
cd /srv/apps/slipbook
sudo sh deploy/scripts/site.sh
```

สคริปต์ตรวจ nginx -t แล้ว reload และรอให้ HTTP ของ SlipBook ตอบ 200 พร้อม {"ok":true} ก่อนขอใบรับรองเฉพาะชื่อนี้ ถ้าเคยเจอ 404 ก่อนถึง Certbot ให้ git pull --ff-only origin main แล้วรัน site.sh ซ้ำได้เมื่อไฟล์และลิงก์ยังตรงกับต้นฉบับ หากไฟล์ถูกแก้ไข สคริปต์จะไม่เขียนทับ ถ้ายังเจอ 404 ให้ตรวจไฟล์และผลลัพธ์ต่อไปนี้ก่อนขอใบรับรอง

```sh
ls -l /etc/nginx/sites-enabled/slipbook.twiniiz.com
cat /etc/nginx/sites-available/slipbook.twiniiz.com
curl --noproxy '*' -i --resolve slipbook.twiniiz.com:80:127.0.0.1 http://slipbook.twiniiz.com/api/health
nginx -T 2>&1 | grep -E 'conflicting server name|slipbook[.]twiniiz[.]com|127[.]0[.]0[.]1:8087'
```

หาก HTTP ผ่านแต่ Certbot ขอใบรับรองไม่สำเร็จ ให้ตรวจ DNS, IPv6, firewall และข้อความจาก Certbot ก่อนลองใหม่ ห้ามปิดการตรวจใบรับรองเพื่อเข้าสู่ระบบ

```sh
curl -fsS https://slipbook.twiniiz.com/api/health
curl -IsS https://keelek.kuayrai.com/ | head -1
# ตรวจเฉพาะเมื่อเปิดใช้งาน KruHub
# curl -IsS https://kruhub.twiniiz.com/ | head -1
grep '^OWNER_PASSWORD=' deploy/.env
```

เปิด https://slipbook.twiniiz.com ใส่รหัสเจ้าของในหน้าล็อกอิน ไม่ต้องใช้ username ดูรหัสในเทอร์มินัลส่วนตัวเท่านั้น ระบบใช้ secure cookie และให้เข้าสู่ระบบใหม่หลังรีสตาร์ตหรือครบ 7 วัน

## 5. อัปเดตครั้งต่อไป

หลัง push โค้ดจากเครื่องพัฒนาขึ้น main แล้ว รันบน VPS เพียงคำสั่งเดียว

```sh
cd /srv/apps/slipbook && sh deploy/scripts/update.sh
```

สำรองเฉพาะ slipbook พร้อมสลิปก่อน git pull --ff-only จาก origin main จากนั้น build และ up เฉพาะ app ใน Compose project slipbook พร้อมตรวจ health โดยไม่รัน init-db หรือ site ซ้ำ SlipBook อาจหยุดชั่วคราวช่วงแทนที่คอนเทนเนอร์ ถ้า build ล้มเหลว ยังไม่สั่งแทนที่ตัวเดิม ถ้า health ไม่ผ่านหลังแทนที่ ระบบไม่ rollback เอง ให้ตรวจ log

```sh
sh deploy/scripts/compose.sh logs --tail=100 app
sh deploy/scripts/backup.sh
```

แนะนำตั้ง cron สำรองทุกวัน เช่น `30 22 * * * cd /srv/apps/slipbook && sh deploy/scripts/backup.sh` ตามเวลา VPS เก็บสำเนาเข้ารหัสนอก VPS ตรวจพื้นที่ว่างและทดสอบกู้คืนในฐานแยก ไฟล์ backups ไม่ถูกลบอัตโนมัติ

หากต้องหยุดเฉพาะ SlipBook ใช้ `sh deploy/scripts/compose.sh stop app` ห้ามใช้ docker system prune, down -v หรือรีสตาร์ต Docker ทั้งเครื่องในการอัปเดต

หยุดทั้งแอปและฐาน SlipBook ชั่วคราวด้วย `sh deploy/scripts/compose.sh stop -t 60` เปิดกลับด้วย `sh deploy/scripts/compose.sh start --wait`
