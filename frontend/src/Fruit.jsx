import React from "react";
export default function Fruit() {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 154" className="fruit">
      <defs>
        <linearGradient id="r" x2=".7" y2="1">
          <stop stopColor="#ff9082" />
          <stop offset="1" stopColor="#f64469" />
        </linearGradient>
        <linearGradient id="g" x2=".4" y2="1">
          <stop stopColor="#a1d88d" />
          <stop offset="1" stopColor="#329b78" />
        </linearGradient>
        <radialGradient id="o" cx=".32" cy=".25" r=".8">
          <stop stopColor="#ffec96" />
          <stop offset="1" stopColor="#ffaa39" />
        </radialGradient>
        <path
          id="spark"
          d="M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10"
          fill="#fff"
        />
        <g id="berry">
          <path
            fill="url(#r)"
            d="M-19 0C-18 -15 17 -15 19 0S7 32 0 32S-21 12 -19 0"
          />
          <path
            fill="#48986b"
            d="M0 -4Q-12 -18 -18 -10L-8 -5L-17 3L-4 0L0 8L5 0L16 2L9 -5L16 -11Q9 -14 0 -4"
          />
          {[
            [-10, 6],
            [9, 6],
            [0, 13],
            [-7, 16],
            [7, 16],
            [0, 24],
          ].map(([x, y]) => (
            <ellipse
              key={x + "-" + y}
              cx={x}
              cy={y}
              rx="1.3"
              ry="2"
              fill="#ffe6ab"
            />
          ))}
        </g>
      </defs>
      <ellipse cx="110" cy="134" rx="73" ry="9" fill="#da738b" opacity=".18" />
      <circle cx="112" cy="83" r="61" fill="#fff" opacity=".35" />
      <path
        fill="url(#g)"
        d="M125 53Q97 56 88 18Q121 16 125 53M128 50Q118 15 155 8Q158 41 128 50M145 95Q160 57 193 66Q187 100 145 95"
      />
      <circle cx="135" cy="74" r="37" fill="url(#o)" />
      <path
        d="M126 48Q142 42 154 55"
        fill="none"
        stroke="#fff2b5"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <g transform="rotate(-22 83 81)">
        <path fill="url(#g)" d="M17 70A66 66 0 0 0 149 70Z" />
        <path fill="#fff6cc" d="M23 70A60 60 0 0 0 143 70Z" />
        <path fill="url(#r)" d="M29 70A54 54 0 0 0 137 70Z" />
        {[-60, -30, 0, 30, 60].map((a) => (
          <path
            key={a}
            transform={"rotate(" + a + " 83 70)"}
            fill="#603647"
            d="M83 96Q76 107 83 107Q90 107 83 96"
          />
        ))}
        <path
          d="M41 80L44 86M51 95Q57 105 66 108"
          stroke="#ffc2ae"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
      </g>
      <use
        href="#berry"
        transform="translate(149 105) rotate(22) scale(1.16)"
      />
      <use href="#berry" transform="translate(115 113) rotate(-20) scale(.8)" />
      <use href="#spark" x="36" y="49" />
      <use href="#spark" x="181" y="33" />
      <use href="#spark" x="24" y="125" />
      <circle cx="65" cy="27" r="4" fill="#edb847" />
      <circle cx="181" cy="116" r="3" fill="#e7af4d" />
    </svg>
  );
}
