"use client";
// Hands the saved content to the parts of the site that run in the browser.
import { createContext, useContext } from "react";
import type { ClientContent } from "@/lib/content";

const Ctx = createContext<ClientContent | null>(null);
export const ContentProvider = ({ value, children }: { value: ClientContent; children: React.ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
export const useContent = () => useContext(Ctx)!;
