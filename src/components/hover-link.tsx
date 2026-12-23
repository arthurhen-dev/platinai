"use client";

import Link from "next/link";
import { useState } from "react";

/** Link que só adianta a página quando o mouse ou o foco chega nele. Em uma tela com 100 jogos, adiantar todos pesa. */
export function HoverLink(props: React.ComponentProps<typeof Link>) {
  const [near, setNear] = useState(false);
  return <Link {...props} prefetch={near ? null : false} onMouseEnter={() => setNear(true)} onFocus={() => setNear(true)} />;
}
