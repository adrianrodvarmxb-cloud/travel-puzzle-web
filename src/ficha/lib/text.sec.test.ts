import { describe, expect, it } from 'vitest';
import { sanitizeHtml } from './text';

describe('REQ-12232: el HTML del proveedor no deja etiquetas a medias', () => {
    const malos = ['Texto. <img src=x onerror=alert(1)//', 'Hola<br><img src=x onerror=alert(1)//', '<p>a</p><svg/onload=alert(1)', '<scr<script></script>ipt src=x', '<a href=javascript:x'];
    it('REQ-12232: todo «<» que no abre o cierra una etiqueta permitida queda escapado, también al sanear dos veces', () => {
        for (const m of malos) for (const out of [sanitizeHtml(m), sanitizeHtml(sanitizeHtml(m))]) {
            expect(`<p>${out ?? ''}</p>`.replace(/<\/?(p|br|strong|em|b|i|ul|ol|li)>/g, ''), m).not.toContain('<');
        }
    });
    it('REQ-12232: el formato permitido se conserva', () => {
        expect(sanitizeHtml('<p class="x">Uno <STRONG >dos</strong\n></p><br/><ul><li>3</li></ul>')).toBe('<p>Uno <STRONG>dos</strong></p><br><ul><li>3</li></ul>');
    });
});
