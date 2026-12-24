import { LANGUAGES } from './tour-rows';

// REQ-12233: el idioma del visitante entra en llaves de caché; fuera de los seis, 'en'.
export function idiomaCatalogo(language: string): string {
    return (LANGUAGES as readonly string[]).includes(language) ? language : 'en';
}
