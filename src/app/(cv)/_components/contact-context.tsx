"use client";

import { createContext, type ReactNode, useContext } from "react";
import type { EmailParts } from "../_lib/email";

type Contact = { emailParts: EmailParts; linkedinUrl: string };

const ContactContext = createContext<Contact | null>(null);

/**
 * Lets pages that cannot receive server props (the error boundary) reach the contact channels.
 * It carries the same split email and public URL the home page already receives (A-03).
 */
export function ContactProvider({ value, children }: { value: Contact; children: ReactNode }) {
  return <ContactContext.Provider value={value}>{children}</ContactContext.Provider>;
}

export function useContact(): Contact | null {
  return useContext(ContactContext);
}
