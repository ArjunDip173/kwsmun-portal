"use client";

import { QRCodeSVG } from "qrcode.react";

export function QrCode({
  value,
  size = 220,
  className,
  level = "M",
}: {
  value: string;
  size?: number;
  className?: string;
  level?: "L" | "M" | "Q" | "H";
}) {
  return (
    <QRCodeSVG
      value={value}
      size={size}
      level={level}
      marginSize={1}
      bgColor="#FFFFFF"
      fgColor="#061B44"
      className={className}
      title="KWSMUN 7.0 QR code"
    />
  );
}
