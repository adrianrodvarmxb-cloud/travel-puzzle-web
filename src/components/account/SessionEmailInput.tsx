'use client';
import { useSessionEmail } from './LoginToBook';

/** REQ-11075: campo de correo de un formulario sin JS propio; con sesión muestra el correo verificado y no se edita. */
export function SessionEmailInput({ name, className, maxLength = 160 }: { name: string; className: string; maxLength?: number }) {
    const sessionEmail = useSessionEmail();
    return <input key={sessionEmail ?? 'sin-sesion'} name={name} type="email" required maxLength={maxLength} autoComplete="email" className={className} defaultValue={sessionEmail ?? undefined} readOnly={!!sessionEmail} />;
}
