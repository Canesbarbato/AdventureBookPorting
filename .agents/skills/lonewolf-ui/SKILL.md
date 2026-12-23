---
name: lonewolf-ui
description: Progetta o migliora l'interfaccia Vue di AdventureBookPorting, confrontando strutture alternative e verificando la lettura mobile quando viene richiesta l'implementazione.
---

# Lone Wolf UI

Usa questa skill per richieste di progettazione o revisione dell'interfaccia di AdventureBookPorting. La fonte di verità è la versione effettivamente in esecuzione e il codice corrente, non un mockup o uno screenshot storico.

## Proposta

1. Apri la schermata interessata nell'app reale e ispezionala, preferibilmente su telefono. Individua gerarchia, navigazione, contenuto, problemi osservabili e componenti Vue già utilizzati. Se non riesci a eseguirla o a visualizzarla, dillo e distingui ciò che il codice mostra dalle ipotesi; non inventare osservazioni.
2. Proponi **due layout strutturalmente diversi** per la stessa schermata: specifica disposizione, ordine dei contenuti, accesso alle azioni e comportamento mobile. Cambiare soltanto colori, font o decorazioni non costituisce un'alternativa strutturale.
3. Scegli un layout motivando il compromesso concreto rispetto all'altro, anche per leggibilità, navigazione e spazio. Mantieni come riferimento lo stile pixel art esistente e la preferenza per superfici piatte e composizione prevalentemente a colonna singola su mobile, salvo indicazioni diverse dell'utente.
4. Se l'utente chiede solo una proposta, fermati alla proposta. Modifica l'app solo quando la richiesta autorizza l'implementazione; una richiesta esplicita di implementazione autorizza a completarla senza una conferma aggiuntiva.

## Implementazione e verifica

- Riusa e adatta i componenti Vue esistenti prima di crearne altri. Per orientarti, controlla `src/views/AdventureView.vue`, `src/views/CharacterSheetView.vue`, `src/components/AppHeader.vue` e `src/components/CharacterSummaryBar.vue`; consulta anche componenti e stili effettivamente coinvolti nella schermata richiesta. Non alterare regole di gioco o stato se non necessario per l'interazione richiesta.
- Verifica nell'app reale a **360 e 390 CSS px di larghezza**. A entrambe le larghezze controlla un **paragrafo lungo**, **scelte che occupano due righe**, l'accesso alla **scheda personaggio con un solo tocco** dalla schermata di lettura e l'assenza di **scroll orizzontale** dell'intera pagina e dei contenitori pertinenti. La scheda deve aprirsi direttamente con una singola azione, senza passare prima da un menu chiuso.
- Usa contenuti di prova rappresentativi se quelli presenti non coprono i casi; non modificare o sovrascrivere salvataggi dell'utente per allestire la prova. Verifica anche che testo e controlli rimangano leggibili e utilizzabili, inclusi focus da tastiera e nomi accessibili.
- Esegui i controlli appropriati al cambiamento e riporta il layout scelto, il compromesso, le verifiche effettuate e gli eventuali limiti. Se un caso o una larghezza non sono verificabili, dichiaralo esplicitamente senza presentarli come superati.
