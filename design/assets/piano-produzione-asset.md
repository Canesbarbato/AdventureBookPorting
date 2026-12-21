# Piano di produzione degli asset

Inventario proposto per Chronicle Engine, basato sulle schermate e sui dati attualmente presenti. È una specifica di produzione, non un elenco di file già realizzati. Le dimensioni sono obiettivi iniziali da verificare sui dispositivi reali; le quantità per illustrazioni e avversari dipendono dalle avventure pubblicabili.

## Regole comuni

- **Direzione:** fantasy scuro, pietra e metallo consumati, verde bosco e accenti oro; sagome semplici, leggibili anche su schermi piccoli. Evitare cornici decorative intorno alla lettura e immagini che contengono testo o controlli.
- **Vettori:** SVG per simboli e marchi; usare `viewBox`, sfondo trasparente e forme pulite. Per le icone monocromatiche usare `currentColor` quando possibile. Esportare da sorgenti modificabili e ottimizzare gli SVG.
- **Immagini:** mantenere un master di qualità; distribuire preferibilmente WebP, con JPEG o PNG quando necessari. PNG è utile per trasparenza o pixel art; evitare compressioni con perdita per dettagli piccoli. Fornire dimensioni responsive e impostare larghezza e altezza per prevenire salti di layout.
- **Accessibilità:** testo, valori e stati restano in HTML. Le icone dei pulsanti hanno un nome accessibile; immagini informative hanno un testo alternativo significativo, quelle puramente decorative `alt=""`. Non affidare uno stato solo al colore. Rispettare la preferenza di movimento ridotto.
- **Diritti:** conservare provenienza, autore, licenza e condizioni di distribuzione di ogni asset. Testi e illustrazioni dei libri non sono automaticamente distribuibili: seguire `CONTENT-LICENSE.md`. Gli asset importati localmente appartengono al contenuto dell'utente.

## 1. Icone funzionali — priorità alta

**Formato:** SVG trasparente, griglia 24 × 24, area utile circa 20 × 20; tratto e peso coerenti. Visualizzazione tipica 20–24 CSS px, con pulsanti di almeno 48 × 48 CSS px. Prevedere versioni a contrasto sufficiente su superfici scure e chiare; hover, focus, selezione e disabilitazione sono gestiti con CSS.

| Asset | Utilizzo |
|---|---|
| Home / menu | Ritorno al menu principale |
| Avventura / libro aperto | Accesso alla storia attiva |
| Scheda personaggio | Apertura Action Chart |
| Zaino | Inventario ed equipaggiamento |
| Dado / numero casuale | Lancio manuale e prove |
| Spade incrociate | Combattimento |
| Salva | Apertura salvataggio |
| Carica | Ripristino partita |
| Indietro | Ritorno alla sezione precedente |
| Chiudi | Chiusura finestre e pannelli |
| Espandi / comprimi | Dettagli, inventario e strumenti |
| Informazioni / avviso / errore | Messaggi e spiegazioni, accompagnati da testo |
| Modifica / aggiungi / elimina | Story Creator e gestione elementi |

Non serve una bitmap distinta per ogni stato o dimensione. Evitare di sostituire i nomi dei comandi con sole icone quando il significato non è immediato.

## 2. Discipline Kai — priorità alta

**10 icone**, SVG 48 × 48, visualizzate normalmente a 32–48 CSS px; silhouette riconoscibili e dettagli non essenziali eliminabili a piccole dimensioni. Uso: selezione delle discipline, riepilogo personaggio e scheda. Selezione, focus e disponibilità sono resi dal componente, non da file duplicati.

| Disciplina nei dati | Indicazione visiva proposta |
|---|---|
| Camouflage | foglia e sagoma nascosta |
| Hunting | arco o traccia di preda |
| Sixth Sense | occhio e raggi |
| Tracking | impronta o tracce |
| Healing | mano e foglia medicinale |
| Weaponskill | lama e bersaglio |
| Mindshield | scudo e simbolo mentale |
| Mindblast | simbolo mentale irradiato |
| Animal Kinship | animale e mano |
| Mind Over Matter | oggetto sospeso e mano |

## 3. Equipaggiamento e risorse — priorità alta

**Formato:** SVG 48 × 48 per icone stilizzate, oppure PNG trasparente 128 × 128 per illustrazioni dettagliate; visualizzazione indicativa 32–64 CSS px. Usare un'inquadratura coerente e margine trasparente. Applicazione: inventario, scelta iniziale, ricompense e scheda. Quantità, nomi, stato equipaggiato ed effetti restano testo e componenti Vue.

| Famiglia | Asset specifici iniziali |
|---|---|
| Armi | ascia, spada, spada corta, spadone, mazza, bastone, lancia, pugnale, martello da guerra |
| Protezioni | elmo, cotta di maglia |
| Consumabili e risorse | pozione curativa, Laumspur, pasto, corone d'oro |
| Esplorazione | zaino, mappa, lanterna, torcia, acciarino |
| Oggetti speciali | messaggio, gemme, pendente a stella di cristallo |
| Fallback | icona neutra per oggetto o arma sconosciuti nelle avventure importate |

Per varianti di contenuto future si possono aggiungere icone specifiche; il fallback deve funzionare senza modifiche al codice per ogni nuovo oggetto.

## 4. Illustrazioni delle scene — priorità alta, produzione per avventura

**Quantità:** una per ogni scena che richieda un'immagine, definita dal piano editoriale dell'avventura; non serve un'immagine per ogni sezione. **Master:** almeno 1600 px sul lato lungo, mantenendo composizione e rapporto originali. **Distribuzione:** WebP responsive, ad esempio larghezze 640, 960 e 1600 px; JPEG come alternativa compatibile. Le proporzioni possono variare: non ritagliare mappe o illustrazioni narrative importanti solo per uniformare il layout.

**Uso:** sopra o vicino al testo della sezione pertinente, senza cornice segnaposto quando l'immagine manca. Ogni immagine informativa richiede un'alternativa testuale che descriva ciò che contribuisce alla storia. Per mappe e immagini ricche di informazioni occorre anche una descrizione accessibile estesa. Non incorporare testo essenziale nell'immagine.

Le illustrazioni importate devono continuare a funzionare anche con formati e rapporti diversi; non presumere che facciano parte della distribuzione pubblica.

## 5. Eroe e avversari — priorità successiva

| Asset | Formato e dimensioni indicative | Utilizzo |
|---|---|---|
| Ritratto generico dell'eroe | WebP 768 × 960, master più grande; PNG se serve trasparenza | Creazione personaggio e scheda; composizione adattabile a mobile |
| Silhouette neutra dell'eroe | SVG o PNG trasparente 256 × 256 | Fallback quando non è disponibile un ritratto |
| Ritratto di avversario generico | WebP 768 × 768 o PNG trasparente | Pannello combattimento quando non esiste un'immagine specifica |
| Avversari specifici | WebP 768–1200 px sul lato lungo, oppure PNG trasparente | Incontri per cui esistono illustrazioni autorizzate; quantità secondo avventura |

Nomi e statistiche devono restare leggibili anche senza immagini. Evitare di identificare un avversario importato con un'immagine specifica non pertinente.

## 6. Identità e icone applicazione — priorità successiva

| Asset | Formato e dimensioni indicative | Utilizzo |
|---|---|---|
| Marchio Chronicle Engine | SVG vettoriale; variante orizzontale e compatta | Intestazione e schermata iniziale; senza dettagli minuscoli |
| Emblema | SVG quadrato | Brand compatto e punto di partenza per icone applicazione |
| Favicon | SVG e/o ICO con dimensioni 16, 32 e 48 px | Scheda del browser |
| Icone installazione | PNG 192 × 192 e 512 × 512; variante maskable 512 × 512 con contenuto nell'area sicura centrale | Manifest web, se si aggiunge il supporto all'installazione |
| Immagine di condivisione, facoltativa | JPEG o PNG 1200 × 630 | Anteprima dei collegamenti, se configurata |

Le icone di installazione richiedono anche manifest e configurazione applicativa: i soli file non abilitano l'installazione.

## 7. Stati e feedback — priorità successiva

| Asset | Formato | Utilizzo |
|---|---|---|
| Vittoria | SVG o WebP trasparente, circa 256 × 256 | Messaggio di completamento, sempre accompagnato da testo |
| Sconfitta | SVG o WebP trasparente, circa 256 × 256 | Stato di fine avventura, senza oscurare le azioni disponibili |
| Caricamento | Preferibilmente CSS/SVG statico con animazione opzionale | Importazione e attese; indicazione testuale e rispetto di `prefers-reduced-motion` |
| Nessun salvataggio / inventario vuoto | SVG semplice, circa 128 × 128 | Stati vuoti, solo se aiuta la comprensione |

## Consegna e integrazione

1. Consegnare sorgenti modificabili, esportazioni ottimizzate, anteprima su sfondi chiari e scuri e registro di diritti/licenze.
2. Usare nomi stabili e descrittivi, ad esempio `icon-save.svg`, `discipline-healing.svg`, `item-sword.svg`; identificare separatamente gli asset delle singole avventure.
3. Verificare su mobile e desktop: leggibilità, contrasto, trasparenze, peso, comportamento senza immagini e accessibilità da tastiera e screen reader.
4. Integrare prima icone funzionali, discipline ed equipaggiamento; poi immagini e identità. Il kit PNG esistente è riferimento progettuale, non un requisito di implementazione.
