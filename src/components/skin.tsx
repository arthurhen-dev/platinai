"use client";

import { createContext, useContext } from "react";
import type { Skin } from "@/lib/theme";

const Context = createContext<Skin>("vidro");
export const SkinProvider = Context.Provider;
/** Qual moldura está em volta. Fora dela, como no overlay, vale a principal. */
export const useSkin = () => useContext(Context);
