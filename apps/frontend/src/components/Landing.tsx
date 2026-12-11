import type { ReactNode } from 'react';

export type LandingProps = { form: ReactNode; formTitle: string; formSubtitle: string; onRegister: () => void; onLogin: () => void };

// Native keeps the compact sign-in screen; the marketing landing exists only on the web (Landing.web.tsx).
export function Landing(_props: LandingProps) { return null; }
export const hasLanding = false;
