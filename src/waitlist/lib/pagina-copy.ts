/** REQ-11673: textos de /lista-de-espera/{token} en el idioma en que el cliente se anotó (español si no se sabe). */
import type { SupportedLanguage } from "@/types";

type Texto = { status: string; title: string; subtitle: string };
export interface PaginaListaEspera { hecho: Texto; baja: Texto; vencido: Texto; fallo: Texto; confirmar: string; verTours: string; wa: string }

const C: Record<SupportedLanguage, PaginaListaEspera> = {
  es: { hecho: { status: "Lista de espera", title: "Listo, ya no te avisaremos", subtitle: "Te sacamos de la lista y el lugar pasa a la siguiente persona." },
    baja: { status: "Lista de espera", title: "¿Ya no te interesa?", subtitle: "Si confirmas, te sacamos de la lista y el lugar pasa a la siguiente persona." },
    vencido: { status: "Enlace vencido", title: "Este enlace ya no está vigente", subtitle: "Las 2 horas para reservar ya pasaron o el lugar pasó a la siguiente persona. Puedes buscar otra fecha en la ficha del tour." },
    fallo: { status: "Lista de espera", title: "No pudimos darte de baja", subtitle: "Algo falló de nuestro lado y sigues en la lista. Intenta de nuevo." },
    confirmar: "Sí, sácame de la lista", verTours: "Ver tours", wa: "Hola Travel Puzzle, tengo una duda sobre la lista de espera." },
  en: { hecho: { status: "Waitlist", title: "Done, we won't notify you anymore", subtitle: "We took you off the list and the spot goes to the next person." },
    baja: { status: "Waitlist", title: "No longer interested?", subtitle: "If you confirm, we'll take you off the list and the spot goes to the next person." },
    vencido: { status: "Link expired", title: "This link is no longer valid", subtitle: "The 2 hours to book have passed or the spot went to the next person. You can look for another date on the tour page." },
    fallo: { status: "Waitlist", title: "We couldn't remove you", subtitle: "Something failed on our side and you're still on the list. Please try again." },
    confirmar: "Yes, take me off the list", verTours: "See tours", wa: "Hola Travel Puzzle, tengo una duda sobre la lista de espera." },
  pt: { hecho: { status: "Lista de espera", title: "Pronto, não vamos mais avisar você", subtitle: "Tiramos você da lista e a vaga passa para a próxima pessoa." },
    baja: { status: "Lista de espera", title: "Não tem mais interesse?", subtitle: "Se confirmar, tiramos você da lista e a vaga passa para a próxima pessoa." },
    vencido: { status: "Link expirado", title: "Este link não é mais válido", subtitle: "As 2 horas para reservar já passaram ou a vaga foi para a próxima pessoa. Você pode procurar outra data na página do tour." },
    fallo: { status: "Lista de espera", title: "Não conseguimos tirar você", subtitle: "Algo falhou do nosso lado e você continua na lista. Tente de novo." },
    confirmar: "Sim, me tire da lista", verTours: "Ver tours", wa: "Hola Travel Puzzle, tengo una duda sobre la lista de espera." },
  fr: { hecho: { status: "Liste d'attente", title: "C'est fait, nous ne vous préviendrons plus", subtitle: "Nous vous avons retiré de la liste et la place passe à la personne suivante." },
    baja: { status: "Liste d'attente", title: "Plus intéressé ?", subtitle: "Si vous confirmez, nous vous retirons de la liste et la place passe à la personne suivante." },
    vencido: { status: "Lien expiré", title: "Ce lien n'est plus valide", subtitle: "Les 2 heures pour réserver sont passées ou la place est allée à la personne suivante. Vous pouvez chercher une autre date sur la fiche de la visite." },
    fallo: { status: "Liste d'attente", title: "Nous n'avons pas pu vous retirer", subtitle: "Une erreur s'est produite de notre côté et vous êtes toujours sur la liste. Veuillez réessayer." },
    confirmar: "Oui, retirez-moi de la liste", verTours: "Voir les visites", wa: "Hola Travel Puzzle, tengo una duda sobre la lista de espera." },
  de: { hecho: { status: "Warteliste", title: "Erledigt, wir benachrichtigen dich nicht mehr", subtitle: "Wir haben dich von der Liste genommen, der Platz geht an die nächste Person." },
    baja: { status: "Warteliste", title: "Kein Interesse mehr?", subtitle: "Wenn du bestätigst, nehmen wir dich von der Liste und der Platz geht an die nächste Person." },
    vencido: { status: "Link abgelaufen", title: "Dieser Link ist nicht mehr gültig", subtitle: "Die 2 Stunden zum Buchen sind vorbei oder der Platz ging an die nächste Person. Auf der Seite der Tour findest du andere Termine." },
    fallo: { status: "Warteliste", title: "Wir konnten dich nicht austragen", subtitle: "Bei uns ist etwas schiefgelaufen und du stehst noch auf der Liste. Bitte versuch es noch einmal." },
    confirmar: "Ja, nimm mich von der Liste", verTours: "Touren ansehen", wa: "Hola Travel Puzzle, tengo una duda sobre la lista de espera." },
  it: { hecho: { status: "Lista d'attesa", title: "Fatto, non ti avviseremo più", subtitle: "Ti abbiamo tolto dalla lista e il posto passa alla persona successiva." },
    baja: { status: "Lista d'attesa", title: "Non ti interessa più?", subtitle: "Se confermi, ti togliamo dalla lista e il posto passa alla persona successiva." },
    vencido: { status: "Link scaduto", title: "Questo link non è più valido", subtitle: "Le 2 ore per prenotare sono passate o il posto è andato alla persona successiva. Puoi cercare un'altra data nella pagina del tour." },
    fallo: { status: "Lista d'attesa", title: "Non siamo riusciti a toglierti", subtitle: "Qualcosa è andato storto da parte nostra e sei ancora in lista. Riprova." },
    confirmar: "Sì, toglimi dalla lista", verTours: "Vedi i tour", wa: "Hola Travel Puzzle, tengo una duda sobre la lista de espera." },
};

// REQ-11673 (el mensaje de WhatsApp sigue en español: lo lee el equipo, REQ-11428)
export function paginaListaEspera(idioma: string | null | undefined): PaginaListaEspera {
  return C[idioma as SupportedLanguage] ?? C.es;
}
