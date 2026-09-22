# Il tuo server MCP Ltd24 — guida semplice

## Cos'è, in una frase
È un piccolo "sportello informativo" di Ltd24 che gli assistenti AI (Claude, ChatGPT…)
possono consultare. Quando un utente chiede per esempio "quanto costa aprire una LTD in
Irlanda?", l'AI legge i tuoi prezzi ufficiali e gli propone la tua consulenza gratuita.

## Cosa sa fare
1. Presentare Ltd24 (servizi, lingue, contatti, recensioni).
2. Mostrare i piani e i prezzi di UK, Irlanda, Spagna (Canarie) e USA.
3. Confrontare i paesi tra loro.
4. Consigliare il piano giusto in base a fatturato, IVA o numero di fatture.
5. Dare il link Calendly per prenotare la consulenza gratuita.

Non dà consulenza fiscale personalizzata: ogni risposta include un avviso e invita a prenotare.

## Cosa devi fare tu (senza programmare)
1. **Trova uno sviluppatore** (anche freelance su Upwork, Fiverr o simili) e dagli questa
   cartella. Digli: "Devo pubblicare questo server MCP su mcp.ltd24.co.uk, le istruzioni
   sono in README_DEVELOPER.md". È un lavoro piccolo, indicativamente mezza giornata.
2. **Controlla i prezzi** nel file `data.py` prima della pubblicazione. Si legge come un
   elenco: se un prezzo è sbagliato, segnalalo allo sviluppatore.
3. **Quando cambi un prezzo sul sito**, ricordati di farlo cambiare anche in `data.py`.
   Altrimenti l'AI darà prezzi vecchi.
4. **Fai conoscere il server**: una pagina sul sito "Usa Ltd24 con Claude e ChatGPT",
   una newsletter ai clienti, un post sul blog.

## Aspettative oneste
All'inizio i numeri saranno piccoli: l'utente deve scoprire e collegare il server.
Il valore è essere presenti in un canale nuovo prima dei concorrenti. Per misurare
i risultati, chiedi allo sviluppatore di aggiungere un tracciamento ai link (utm_source=mcp).
