'use client';
import { useEffect, useState } from 'react';
import { getProviders } from 'next-auth/react';
import { googleOffered } from '@/accounts/lib/google-signin';

/** REQ-11677: muestra «Entrar con Google» solo si el servidor tiene Google configurado (oculto mientras se pregunta). */
export function useGoogleSignIn(): boolean {
    const [on, setOn] = useState(false);
    useEffect(() => {
        let vivo = true;
        getProviders().then((p) => { if (vivo) setOn(googleOffered(p)); }).catch(() => {});
        return () => { vivo = false; };
    }, []);
    return on;
}
