// npx vitest run src/components/account/VerifyLogin.test.ts
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { VerifyLogin } from './VerifyLogin';
import { SIGN_IN } from '@/accounts/lib/sign-in-copy';

describe('REQ-12491: el enlace de acceso avisa si el correo no es tuyo (F85)', () => {
    it('REQ-12491: muestra el correo y el aviso, en los 6 idiomas', () => {
        for (const c of Object.values(SIGN_IN)) {
            const html = renderToStaticMarkup(createElement(VerifyLogin, { email: 'a@x.mx', exp: '1', sig: 's', c }));
            expect(html).toContain('a@x.mx');
            expect(c.notYours.length).toBeGreaterThan(10);
            expect(html).toContain(c.notYours);
        }
    });
});
