/**
 * REQ-11174 · Respuestas reales de TourCMS para las pruebas (lección M4).
 * SHOW_TOUR_107_NEW_BOOKING: nodo `new_booking` de Show Tour del producto 107 («OTA Test 1 freesale») del canal de prueba 3930
 * de Palisis, ya leído por parseTourcmsXml. Tomado de la corrida 50302490924 de «Prueba TourCMS (canal 3930)», 18-12-2026.
 * Son datos de demostración de Palisis, no de Extime ni de clientes.
 */
import type { XmlNode } from "./xml";

export const SHOW_TOUR_107_NEW_BOOKING: XmlNode = {
  "people_selection": {
    "rate": [
      {
        "label_1": "Adult",
        "label_2": "",
        "minimum": "1",
        "maximum": "30",
        "rate_id": "r1",
        "agecat": "a",
        "agerange_min": "12",
        "agerange_max": "63",
        "from_price": "18.00",
        "from_price_display": "&#8364;18"
      },
      {
        "label_1": "Children",
        "label_2": "",
        "minimum": "1",
        "maximum": "30",
        "rate_id": "r2",
        "agecat": "c",
        "agerange_min": "3",
        "agerange_max": "11",
        "from_price": "14.00",
        "from_price_display": "&#8364;14"
      },
      {
        "label_1": "Infant",
        "label_2": "",
        "minimum": "1",
        "maximum": "30",
        "rate_id": "r3",
        "agecat": "i",
        "agerange_min": "0",
        "agerange_max": "2",
        "from_price": "0.00",
        "from_price_display": "&#8364;0"
      },
      {
        "label_1": "Senior",
        "label_2": "",
        "minimum": "1",
        "maximum": "30",
        "rate_id": "r4",
        "agecat": "s",
        "agerange_min": "64",
        "agerange_max": "99",
        "from_price": "12.00",
        "from_price_display": "&#8364;12"
      }
    ]
  },
  "date_selection": {
    "date_type": "DATE"
  },
  "required_fields": {
    "field": [
      {
        "name": "firstname",
        "scope": "allpax",
        "require": "required"
      },
      {
        "name": "surname",
        "scope": "allpax",
        "require": "required"
      },
      {
        "name": "tel_mobile",
        "scope": "leadpax",
        "require": "required"
      }
    ]
  },
  "additional_criteria": {
    "criteria": {
      "name": "named_tickets"
    }
  }
};
