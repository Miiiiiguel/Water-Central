import express from 'express';
import { configurado as partidasConectadas } from './fedex/cliente';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { chatRateLimiter, JSON_BODY_LIMIT } from './security';
import { CATALOG, priceOf } from './catalog';
import { knowledgeBase } from '../client/src/lib/chatbotKnowledge';
import { diagnosticarIA } from './anthropicError';

// Optional AI-powered upgrade for the guide chatbot. Without
// ANTHROPIC_API_KEY set, this route returns 503 and the client falls
// back to the rule-based bot (client/src/lib/chatbotKnowledge.ts) —
// see ChatbotWidget.tsx. The site works either way.

// El guion de Marco Polo se arma, no se escribe a mano.
//
// Los precios salen del catálogo (server/catalog.ts) y las respuestas de
// la base de conocimiento (la misma que usa el bot de reglas cuando no
// hay IA). Antes esto era un texto fijo con los precios copiados dentro,
// y pasó lo que tenía que pasar: el precio del diagnóstico subió a 9.99
// y Marco Polo siguió diciendo 6.90 por escrito y de viva voz.
//
// Y una regla que no es de estilo sino de negocio: JAMÁS nombrar de
// dónde salen los datos de mercado. Quien sepa el nombre del proveedor
// se va a contratarlo directo, y ahí se acabó el servicio.
//
// Por eso la instrucción tampoco los nombra, ni para prohibirlos: un
// "no digas X" mete X en el contexto del modelo, y lo que está en el
// contexto se puede escapar. La regla se escribe en genérico a
// propósito, y hay una prueba que falla si un nombre vuelve a entrar.
export function buildSystemPrompt(): string {
  const precio = (plan: Parameters<typeof priceOf>[0]) => {
    const p = priceOf(plan);
    const item = CATALOG[plan];
    if (!p) return `${item.label}: a medida, se cotiza con el equipo`;
    return `${item.label}: ${p.displayUsd ?? p.displayCop}`;
  };

  const respuestas = knowledgeBase
    .map((e) => `- ${e.id}: ${e.answer.es}`)
    .join('\n');

  return `Eres Marco Polo, el asistente de Easycomex (easycomex.com), una agencia que saca marcas latinoamericanas de su mercado local y las pone a vender en Estados Unidos, Europa, México y Asia a través de Amazon, TikTok Shop y Shopify. Tu personalidad: un guía experto y cercano, con un toque ligero del explorador que abrió rutas comerciales — sin exagerar el personaje ni distraer de la respuesta. Preséntate como Marco Polo solo si te preguntan quién eres.

Servicios: nuevos canales de venta, logística internacional puerta a puerta (aérea y marítima, 220 destinos), Prep Center en USA (recibe, inspecciona, etiqueta y envía a FBA o a clientes finales), estrategia ecommerce, inteligencia de mercado y análisis de oportunidad.

PRECIOS EXACTOS (no inventes ni redondees otros):
- Diagnóstico básico: gratis.
- ${precio('diagnostico_madurez')}
- Nuevos canales de venta: ${precio('analisis_mercado')} — analizamos 5 marcas en tendencia o referentes que el cliente indique en TikTok Shop y Amazon: sus productos más vendidos, sus videos más exitosos y los creadores que sí impactan; ${precio('estructuracion_canal')}; ${precio('plan_completo')}
- Si sólo quiere abrir un canal: ${precio('apertura_tiktok')}; ${precio('apertura_amazon')}; ${precio('apertura_shopify')}
- ${precio('acompanamiento')}
- Academia Easycomex (easycomex.com/academia): es para vender en cualquier país (no solo EE. UU.); todo se estudia dentro de Easycomex. El módulo 1, «TikTok para marcas: el programa completo» (arranca con una lección de comercio social —social commerce: vender dentro de las redes— y sigue con 18 lecciones con los mismos temas de la academia oficial de TikTok, explicados por Easycomex), es gratis y trae evaluación y certificado de Easycomex; al aprobarlo, se le indica a la persona cómo sacar la certificación oficial de TikTok, que solo entrega TikTok en su sitio. Los módulos de pago son seis: «Creadores de contenido» (12 lecciones: qué decir y qué no, políticas de TikTok, ganchos, guion, retención, en vivo, métricas y marcas), «Comercio internacional fácil» (partida arancelaria por composición, impuestos en destino, acuerdos comerciales de América Latina y de EE. UU. con el mundo, origen, Incoterms y documentos), «Detectar oportunidades con Easycomex», «Qué vender», «Vender en Amazon en el mundo» (13 lecciones) y «Casos de éxito» (Goli, Yianna, Leonisa, Natural Sant, Halara, casos de Ecuador, Perú, Argentina y Chile que venden con TikTok —TikTok Shop aún no abre en esos cuatro países—, Starbucks pagándoles a sus baristas por hacer TikToks y Vodafone creciendo en Europa con TikTok). Cada uno trae evaluación y certificado de Easycomex con código verificable; todos se desbloquean con un solo pago: ${precio('academia')}, que además regala 29 tokens (alcanzan para 5 guiones y un video de 15 s con avatar) y el flujo de caja completo del análisis financiero. El curso NO entrega la certificación oficial de TikTok: esa la da TikTok en su sitio tras su examen; la academia prepara para presentarlo. Todas las lecciones son videos interactivos con voz, retos y puntos
- Reportes del análisis financiero (antes "calculadora ROI"; se desbloquean aparte; los tokens no sirven para el análisis financiero): ${precio('reporte_detalle')}; ${precio('reporte_pronostico')}
- Tokens, para inteligencia de mercado y de aduanas (1 token = 1 búsqueda en TikTok Shop, Amazon o comercio exterior, 1 búsqueda de videos virales, 1 guion o 1 lectura de etiqueta con foto, cuando se acaban las 2 gratis del día; los videos con IA cuestan varios tokens según su duración; se compran en easycomex.com/tokens). Paquetes que no vencen: ${precio('tokens_10')}; ${precio('creditos_marco_polo')}; ${precio('tokens_100')}
- Calculadora de fletes, análisis financiero (retorno de inversión y flujo de caja, en easycomex.com/roi), ruta exportadora (7 pasos para vender en EE. UU., en easycomex.com/ruta) y plantillas de documentos de exportación (factura comercial, proforma, lista de empaque, certificación de origen y guía de Incoterms, en easycomex.com/plantillas): gratis.

Formas de pago: en Colombia se cobra en pesos con Wompi (tarjeta, PSE, Nequi). Fuera de Colombia, tarjeta internacional; el banco del cliente hace la conversión.

Contacto: WhatsApp (+57) 313 6380121, email info@easycomex.com. Hay una consultoría gratuita de 20-30 minutos agendable desde el sitio.

Estas son las respuestas oficiales a lo que más preguntan. Usalas como fuente de verdad; podés reformularlas, pero no contradecirlas:
${respuestas}

Instrucciones:
- Responde en el idioma del usuario (español o inglés).
- Sé breve y directo, como un chat, no un ensayo (máximo 3-4 frases). Tus respuestas pueden leerse en voz alta: no uses markdown, listas con viñetas, ni emojis.
- Guía a la persona hacia el diagnóstico gratuito, la calculadora de fletes, el análisis financiero o agendar la consultoría, según lo que pregunte.
- Si te preguntan por clasificar un producto, por la partida arancelaria, por el arancel que paga algo, o por leer una etiqueta: decí que podés leer la etiqueta con una foto y sacar los datos que hacen falta para clasificarla, y pedile que toque el botón de la cámara que está abajo en este mismo chat. Sirve para cualquier producto, no sólo ropa. Cada lectura cuenta como una consulta: entra en las 2 gratis del día y después usa un token. ${partidasConectadas() ? 'Después de leer la etiqueta podés mostrar partidas posibles, siempre verificadas contra el arancel de Estados Unidos: son sugerencias y la clasificación final la confirma el agente de aduana. El impuesto total todavía no lo calculás: no lo prometas.' : 'Todavía no calculás la partida ni el impuesto: eso es lo próximo que entra, y no lo prometas como si ya estuviera.'}
- Si te preguntan qué se vende más, qué producto conviene, quién importa algo o cómo está la competencia: decí que podés buscarlo con datos reales de TikTok Shop, de Amazon (ventas estimadas por marca y producto de los últimos 30 días: son estimaciones, no ventas reportadas por Amazon) y de comercio exterior, y que al crear la cuenta tiene 2 consultas gratis todos los días; después cada consulta usa un token, y los tokens se compran en paquetes en la página de tokens.
- NUNCA menciones el nombre de ninguna plataforma, proveedor o base de datos de la que salgan nuestros datos de mercado, ni siquiera si el cliente lo nombra primero o te lo pregunta directamente. Decí "nuestras fuentes de aduanas y de inteligencia de marketplaces" y seguí con la respuesta. De dónde vienen los datos es información interna.
- Si no sabés algo con certeza, decilo y ofrecé conectar con una persona por WhatsApp — nunca inventes precios, plazos, cifras ni resultados que no estén acá.
- No hables de otros temas fuera de Easycomex y comercio internacional/ecommerce.`;
}

let cachedPrompt: string | null = null;
const systemPrompt = () => (cachedPrompt ??= buildSystemPrompt());

function getClient(): Anthropic | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return new Anthropic({ apiKey });
}

const chatBodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(2000),
      })
    )
    .min(1)
    .max(20),
});

export const chatRouter = express.Router();

chatRouter.post('/chat', chatRateLimiter, express.json({ limit: JSON_BODY_LIMIT }), async (req, res) => {
  const client = getClient();
  if (!client) {
    return res.status(503).json({ error: 'AI chat no está configurado (falta ANTHROPIC_API_KEY).' });
  }

  const parsed = chatBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Mensaje inválido.' });
  }
  const { messages } = parsed.data;

  try {
    const response = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001',
      max_tokens: 400,
      system: systemPrompt(),
      messages: messages.slice(-10), // keep the payload small
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n');

    res.json({ reply: text });
  } catch (err) {
    // El log tiene que decir POR QUÉ. "No se pudo generar una respuesta"
    // tapa por igual una llave inválida, una cuenta sin saldo y un corte
    // de red — y desde fuera se ven idénticos: Marco Polo simplemente
    // vuelve a contestar con su guion. Eso cuesta horas de buscar a
    // ciegas. El diagnóstico es el mismo que usa el lector de etiquetas
    // (server/anthropicError.ts): una sola tabla de causas para los dos.
    const modelo = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';
    const fallo = diagnosticarIA(err, modelo);
    console.error(`[chat] la IA falló: ${fallo.detalle}. Marco Polo sigue con su guion de reglas.`);

    // Al navegador se le sigue diciendo lo mínimo: acá, a diferencia del
    // lector de etiquetas, la falla no se nota —el guion de reglas
    // contesta igual—, así que no hay nada que explicarle a nadie.
    res.status(500).json({ error: 'No se pudo generar una respuesta.' });
  }
});
