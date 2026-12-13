'use client';

import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import type { TourDetailClient } from './TourDetailClient';

/**
 * REQ-11396: la ficha vieja de tours (plantilla anterior a la ficha única) se pide solo cuando se pinta. En App Router
 * todos los componentes de cliente que importa una ruta bajan en cada visita; importada directo, la ficha única (viajes y
 * tours) cargaba también este código. Con SSR: el HTML del servidor es el mismo de antes; solo cambia cuándo baja el JS.
 */
const Ficha = dynamic(() => import('./TourDetailClient').then((m) => m.TourDetailClient));

// REQ-11396
export function TourDetailClientLazy(props: ComponentProps<typeof TourDetailClient>) {
  return <Ficha {...props} />;
}
