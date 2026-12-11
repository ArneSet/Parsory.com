/** Reviewed German replies. The shared catalog owns IDs, actions and technical examples. */
interface GermanAnswer {
  title: string;
  summary: string;
  steps: readonly string[];
  note?: string;
  snippetTitle?: string;
}

export const GERMAN_ANSWERS: Readonly<Record<string, GermanAnswer>> = {
  "sales-what-is-parsory": {
    title: "So lesen Assistenten dein Angebot",
    summary: "Parsory zeigt dir, was ein KI-Assistent auf deiner Website lesen kann. Ein Kunde sieht zum Beispiel einen Preis, der erst beim Laden der Seite erscheint. Im kostenlosen Scan erkennst du diesen Unterschied. Mit Pro kann Parsory eine lesbare Version neben deiner bestehenden Website hosten.",
    steps: [
      "Prüfe eine öffentliche Angebotsseite kostenlos. Der Bericht vergleicht die erste Antwort des Servers mit der Seite, die der Browser nach dem Laden von JavaScript zeigt.",
      "Suche nach einer Leistung, einem Preis oder einem Kontaktweg. Zum wichtigsten offenen Befund bekommst du direkt einen konkreten Lösungsvorschlag.",
      "Für die eigene Website kannst du das Kit freischalten und deinem Webpartner geben. Mit Pro übernimmt Parsory das Hosting eines lesbaren Endpunkts für deine überwachte Domain.",
    ],
  },
  "sales-sme-trades-non-technical": {
    title: "Der erste Scan für deinen Betrieb",
    summary: "Nimm eine Seite, die dir Anfragen bringt, etwa die Beschreibung einer Leistung. Gib ihre öffentliche Adresse ein. Im Bericht siehst du, ob der Scan den Namen der Leistung, einen veröffentlichten Preis und den Kontaktweg erfasst hat. So kannst du deinem Webpartner genau zeigen, was fehlt.",
    steps: [
      "Wähle im kostenlosen Bericht eine wichtige fehlende Angabe. Der erste vollständige Lösungsvorschlag ist inklusive.",
      "Für Änderungen auf deiner Website kannst du deinem Webpartner den Berichtslink und das freigeschaltete Kit geben. Nach der Veröffentlichung prüfst du dieselbe Seite erneut.",
      "Mit Pro hostet Parsory den Agenten-Endpunkt aus dem jüngsten abgeschlossenen öffentlichen Scan. Du kannst wöchentliche Prüfungen einrichten und pflegst deine Angebote weiter auf deiner Website.",
    ],
    note: "Anfragen, Verkäufe und Gewinn siehst du in deinen eigenen Geschäftszahlen. Der Scan misst die technische Lesbarkeit.",
  },
  "sales-business-outcomes": {
    title: "Woran du den Nutzen erkennst",
    summary: "Wähle ein Angebot, für das du gefunden werden möchtest. Parsory zeigt dir, ob sich Name, Preis und Kontaktweg aus der öffentlichen Seite auslesen lassen. Nach einer Änderung kannst du genau diese Angaben vergleichen. Ob mehr Anfragen und Verkäufe entstehen, zeigen deine eigenen Zahlen.",
    steps: [
      "Halte fest, welche Angaben der erste Scan gefunden hat. Wähle eine wichtige Lücke und öffne den zugehörigen Befund.",
      "Prüfe nach der Veröffentlichung dieselbe URL erneut. Bei einem gehosteten Pro-Endpunkt kannst du zusätzlich get_overview oder get_pricing mit deiner Website abgleichen.",
      "Beobachte Verweise, Anfragen und Bestellungen über die Zeit. Aus dem Score lässt sich weder dein Umsatz noch der Anteil des Internetverkehrs durch Agenten im Jahr 2027 vorhersagen.",
    ],
  },
  "product-scoring-10-checks": {
    title: "Wie der Lesbarkeitswert entsteht",
    summary: "Der Lesbarkeitswert von 0 bis 100 ist die Summe aus zehn Prüfungen. Bei jeder stehen der Befund, die erreichten Punkte und das Maximum. Drei zusätzliche Werte helfen dir einzuschätzen, wo sich eine Änderung lohnt.",
    steps: [
      "Perception bewertet unter anderem den Text vor der JavaScript-Ausführung, die Crawler-Regeln und die Serverantwort.",
      "Structure prüft Metadaten, strukturierte Daten, Seitenbereiche, Überschriften und lesbaren Text.",
      "Operability berücksichtigt maschinenlesbare Dateien, Auffindbarkeit und aufrufbare Funktionen. Vergleiche nach einer Änderung den jeweiligen Einzelbefund.",
    ],
  },
  "product-10-files-explained": {
    title: "Die zehn Dateien im Headless Kit",
    summary: "Ein freigeschalteter Bericht enthält zehn Dateien für die geprüfte Domain. Im kostenlosen Bericht siehst du die Dateiliste und die Vorschau. Die vollständigen Inhalte sind im freigeschalteten ZIP enthalten.",
    steps: [
      "llms.txt und llms-full.txt beschreiben die Seite. Hinzu kommen eine MCP Server Card und ein API-Katalog.",
      "Das Kit enthält außerdem Starter für MCP und Markdown, strukturierte Daten sowie einen Vorschlag für die Crawler-Regeln.",
      "AI_IDE_FIX_PROMPT.md beschreibt die Umsetzung. Mit MANIFEST.sha256 kann dein Webpartner die Dateien prüfen.",
    ],
  },
  "product-stack-compatibility": {
    title: "Die passende Integration für deine Website",
    summary: "Für den ersten Scan reicht eine öffentliche URL. Das funktioniert auch mit Shopify, WordPress, Webflow und Next.js. Für die spätere Integration ist entscheidend, wer bei dir öffentliche Dateien und HTTP-Antworten verwalten kann.",
    steps: [
      "Bei Next.js kann dein Entwickler das Kit in einer Vorschau bereitstellen und die öffentlichen Pfade prüfen.",
      "Bei WordPress prüft dein Webpartner zuerst, welche strukturierten Daten das Theme und die Plugins bereits ausgeben.",
      "Bei Shopify oder Webflow klärst du, welche Pfade dein Hosting zulässt. Alternativ stellt Parsory auf Pro einen eigenen Endpunkt neben dem Shop bereit.",
    ],
  },
  "product-security-privacy": {
    title: "Welche Zugriffsrechte der Scan braucht",
    summary: "Für den Scan braucht Parsory die Adresse einer öffentlich erreichbaren Seite. Parsory ruft sie ab und lädt sie in einem isolierten Browser. Zugangsdaten zu deinem Shop, Hosting oder Kundenkonto bleiben bei dir.",
    steps: [
      "Wähle eine Seite, die öffentlich geprüft werden darf. Halte Passwörter, private Links, Kundendaten und API-Schlüssel aus dem Chat heraus.",
      "Der Scanner prüft Netzwerkziele und Weiterleitungen, sperrt private Netzbereiche und verwendet die Web-Ports 80 und 443.",
      "Die Datenschutzerklärung beschreibt die Verarbeitung und Dienstleister. Bei Fragen zu deinem Konto oder einem Löschwunsch kannst du das Supportformular nutzen.",
    ],
  },
  "product-badges-reports": {
    title: "Das Badge zum öffentlichen Bericht",
    summary: "Aus einem abgeschlossenen öffentlichen Scan kann Parsory ein SVG-Badge für deine Domain bereitstellen. Verlinke es auf den öffentlichen Domainbericht, damit Leser den Wert nachvollziehen können.",
    steps: [
      "Führe einen öffentlichen Scan aus und öffne den Domainbericht.",
      "Binde die Badge-Adresse /api/badge/<domain> in dein README oder deine Website ein. Prüfe sie nach dem nächsten öffentlichen Scan erneut.",
    ],
    snippetTitle: "Einbettung im Markdown-Format",
  },
  "product-roadmap": {
    title: "Aktuelle Funktionen und öffentliche Roadmap",
    summary: "Du kannst heute öffentliche Seiten prüfen, das Kit mit zehn Dateien freischalten oder mit Pro einen lesenden MCP-Endpunkt betreiben. Auf der öffentlichen Roadmap siehst du die nächsten Entwicklungsschritte.",
    steps: [
      "Die Preisseite zeigt, was in den aktuellen Tarifen enthalten ist.",
      "Die Roadmap führt tiefere Prüfungen mehrerer Seiten und Vergleiche mit Wettbewerbern als nächste Schritte. Eigene Hostnamen und Daten zu Zitierungen sind als geplant ausgewiesen.",
    ],
  },
  "sales-second-door-no-rebuild": {
    title: "Deine bestehende Website kann bleiben",
    summary: "Du behältst deine Website, deine Domain und deinen Hoster. Parsory kann auf parsory.com einen zusätzlichen lesenden Endpunkt betreiben, über den Assistenten Informationen zu deinem Angebot abrufen können.",
    steps: [
      "Prüfe zuerst eine öffentliche Seite. Für diesen Scan brauchst du keinen CMS-Zugang.",
      "Für die gehostete Variante fügst du im Pro-Dashboard deine Domain hinzu und führst einen öffentlichen Scan durch. Danach kannst du den Endpunkt selbst öffnen.",
      "Möchtest du Dateien auf deiner eigenen Domain veröffentlichen, gib deinem Webpartner das freigeschaltete Kit. Er kann die Änderungen vorab testen.",
    ],
  },
  "sales-managed-hosting": {
    title: "Das übernimmt Parsory für dich",
    summary: "Du pflegst dein Angebot weiter auf deiner Website. Mit Pro Continuous übernimmt Parsory das Hosting einer eigenen Leseadresse für kompatible Assistenten. Jeder abgeschlossene öffentliche Scan aktualisiert die dort abrufbaren Angaben.",
    steps: [
      "Starte kostenlos mit einer Seite, die du gut kennst. Schau im Bericht nach einer wichtigen Angabe, etwa einer Leistung oder einem Preis.",
      "Soll Parsory das Hosting übernehmen, füge die Domain im Pro-Dashboard hinzu. Öffne nach dem ersten abgeschlossenen öffentlichen Scan den MCP-Endpunkt und prüfe seine Antwort. Für regelmäßige Prüfungen kannst du die wöchentliche Überwachung nutzen.",
      "Änderungen an deiner eigenen Website bleiben in der Hand deines Webpartners. Mit dem freigeschalteten Kit kann er die Dateien veröffentlichen und das Ergebnis durch einen neuen Scan prüfen.",
    ],
  },
  "sales-why-not-free-checkers": {
    title: "Was Parsory zusätzlich zu HTTP-Headern prüft",
    summary: "Mit Parsory kannst du über die Header hinaus prüfen, welche Angebotsdetails schon die erste HTML-Antwort enthält und welche erst im Browser erscheinen. Das Ergebnis lässt sich als Kit auf deinem Host oder als abfragbarer Endpunkt bei Parsory nutzen.",
    steps: [
      "Der kostenlose Vergleich zeigt den Unterschied und den wichtigsten offenen Lösungsvorschlag.",
      "Im freigeschalteten Kit erhält dein Webpartner Dateien mit Prüfsummen für die eigene Bereitstellung.",
      "Pro ergänzt Hosting und wöchentliche Prüfungen für bis zu fünf Domains.",
    ],
  },
  "sales-how-fast-results": {
    title: "Den ersten Befund überprüfen",
    summary: "Dein erstes Ergebnis ist der fertige Scanbericht für die gewählte Seite. Er hält den Ausgangszustand fest. Sobald eine Änderung veröffentlicht ist, kannst du dieselbe URL erneut prüfen und die betreffenden Angaben direkt vergleichen.",
    steps: [
      "Starte mit einer Seite, deren Angebot du gut kennst. Schau dir die erkannten Angaben und den wichtigsten offenen Befund an.",
      "Gib den Befund an deinen Webpartner. Der Zeitbedarf hängt von der Änderung und seinem Veröffentlichungsprozess ab.",
      "Bei Pro kannst du nach einem abgeschlossenen öffentlichen Scan auch den Endpunkt deiner überwachten Domain öffnen und prüfen.",
    ],
  },
  "billing-invoices-vat": {
    title: "Deine Rechnung als PDF",
    summary: "Melde dich mit der E-Mail-Adresse vom Kauf an. Über Manage Billing im Dashboard öffnest du das Stripe-Kundenportal und kannst die verfügbaren Rechnungen als PDF herunterladen.",
    steps: ["Wähle im Portal die gewünschte Rechnung aus.", "Für eine fehlende Rechnung sende dem Abrechnungssupport das Kaufdatum. Auf der Preisseite findest du den Hinweis zu § 19 UStG."],
    note: "Rechnungsdaten für die nächste Abrechnung kannst du im Portal prüfen.",
  },
  "billing-credits-missing": {
    title: "Eine fehlende Freischaltung prüfen",
    summary: "Nach der Zahlungsbestätigung aktualisiert Parsory das zugehörige Konto. Prüfe zuerst, ob du mit der beim Kauf verwendeten E-Mail-Adresse angemeldet bist, und lade das Dashboard neu.",
    steps: ["Ein Pass schreibt drei Freischaltungen gut. Eine Freischaltung wird beim Entsperren eines Berichts verwendet.", "Fehlt der Kauf weiter, nenne dem Abrechnungssupport das Kaufdatum und die E-Mail-Adresse vom Beleg. Kartendaten gehören nicht ins Ticket."],
  },
  "billing-plans-compare": {
    title: "Free, einmaliger Pass und Pro im Vergleich",
    summary: "Für 0 € siehst du die Befunde und den ersten Lösungsvorschlag. Mit dem Pass für einmalig 8,99 € schaltest du drei Berichte samt Kit frei. Pro Continuous kostet 18,95 € pro Monat und ergänzt Hosting und Monitoring für bis zu fünf Domains.",
    steps: [
      "Kostenlos bekommst du die Bewertungen, alle Befundzusammenfassungen, den ersten vollständigen Lösungsvorschlag sowie fünf Vorschauzeilen und die Dateiliste.",
      "Eine Pass-Freischaltung umfasst für einen Bericht die übrigen Lösungsvorschläge, llms.txt, Roh-JSON und das Kit mit zehn Dateien. Die drei Guthaben verfallen nicht.",
      "Pro bietet zusätzlich unbegrenzte Freischaltungen für überwachte Projekte, gehostete Endpunkte, wöchentliche Prüfungen, API-Schlüssel für CI/CD und Remote MCP.",
    ],
  },
  "cancel-subscription": {
    title: "Pro Continuous kündigen",
    summary: "Du kannst Pro im Stripe-Kundenportal verwalten oder die Kündigungsseite ohne Anmeldung nutzen.",
    steps: ["Gib auf der Kündigungsseite deine Vertrags-E-Mail an, wähle die Kündigungsart und prüfe die Angaben vor dem Bestätigen.", "Alternativ öffnest du Manage Billing im Dashboard. Das wirksame Vertragsende steht in der Kündigungsbestätigung."],
  },
  "withdrawal-refund": {
    title: "Widerruf und Erstattung",
    summary: "In der zweisprachigen Widerrufsbelehrung findest du die Bedingungen für Verbraucher und das Musterformular für deine Erklärung.",
    steps: ["Öffne die Widerrufsbelehrung und folge den dort genannten Kontaktwegen.", "Geht es um eine Doppelbelastung oder einen fehlenden Kauf, nenne dem Abrechnungssupport die Vertrags-E-Mail und das Kaufdatum."],
  },
  "auth-otp-missing": {
    title: "Wenn der Anmeldecode fehlt",
    summary: "Parsory sendet einen sechsstelligen Anmeldecode an die eingegebene Adresse. Prüfe die Schreibweise sowie den Spam- oder Quarantäneordner.",
    steps: ["Suche im Postfach nach Parsory und verwende den zuletzt angeforderten Code.", "Bei vielen Anfragen kann eine Wartezeit greifen. Falls weiter keine Mail ankommt, nenne dem Support den Zeitpunkt der Anfrage. Behalte den Code für dich."],
  },
  "auth-anonymous-scans": {
    title: "Anonyme Scans im Dashboard finden",
    summary: "Bei freigegebenem öffentlichem Zugang kannst du vor der Anmeldung scannen. Wenn du dich danach im selben Browser per E-Mail anmeldest, kann Parsory die mit dem anonymen Cookie verknüpften Berichte deinem Dashboard zuordnen.",
    steps: ["Nutze dasselbe Browserprofil und behalte das Parsory-Cookie bis zur Bestätigung des Anmeldecodes.", "Falls du den Browser gewechselt oder das Cookie gelöscht hast, öffne den gespeicherten Berichtslink oder prüfe die Seite nach der Anmeldung erneut."],
  },
  "scanner-failed-tls-waf": {
    title: "Die Ursache eines Scanfehlers eingrenzen",
    summary: "Schau zuerst auf die konkrete Fehlermeldung im Bericht. Die Antwort der öffentlichen URL und der Zeitpunkt des Scans helfen deinem Hoster bei der Eingrenzung.",
    steps: ["Bei TLS-Fehlern kann dein Hoster das Zertifikat, die Laufzeit und die Zertifikatskette des Hostnamens prüfen.", "Bei HTTP 403 oder einer Browser-Challenge prüfe die Sicherheitsprotokolle zum Scanzeitpunkt.", "Bei gesperrten Netzadressen ist eine öffentliche URL auf Port 80 oder 443 erforderlich. Bei Zeitüberschreitungen oder 5xx hilft ein Blick auf den Server und die Parsory-Statusseite."],
    snippetTitle: "HTTP-Antwort und TLS-Verbindung prüfen",
  },
  "scanner-ssr-gap-score": {
    title: "Was erst im Browser sichtbar wird",
    summary: "Ein Browser kann nach dem ersten Laden per JavaScript Text ergänzen. Parsory vergleicht die ursprüngliche HTML-Antwort mit der gerenderten Seite. Eine Lücke bedeutet, dass Lesern der ersten Antwort ein Teil des Angebots fehlen kann.",
    steps: ["Vergleiche bei einer konkreten Leistung oder einem Preis die beiden Ansichten im Bericht.", "Fehlt die Angabe in der ersten Antwort, frage deinen Webpartner, wie der Server den entscheidenden Text direkt mitliefern kann.", "Prüfe nach der Veröffentlichung dieselbe Seite erneut und vergleiche den Einzelbefund."],
  },
  "scanner-rescan-cache": {
    title: "Änderungen mit einem frischen Scan prüfen",
    summary: "Wiederholte Anfragen können einen vorhandenen öffentlichen Bericht verwenden. Mit der Schaltfläche für den erneuten Scan im Bericht forderst du eine frische Prüfung derselben URL an.",
    steps: ["Öffne zuerst die veröffentlichte Seite oder Datei und prüfe ihren Inhalt. Ein CDN kann noch eine frühere Fassung ausliefern.", "Löse im Bericht Rescan this URL aus und vergleiche danach den betroffenen Befund."],
  },
  "integration-managed-storefront": {
    title: "Shopify oder Webflow anbinden",
    summary: "Beginne mit einer veröffentlichten Produkt- oder Leistungsseite aus Shopify oder Webflow. Wenn dein Shopsystem den Zugriff auf Dateien einschränkt, kann Parsory auf Pro einen lesenden Endpunkt für deine Domain hosten. Er liegt neben deinem Shop auf parsory.com.",
    steps: ["Gleiche im ersten Bericht Produktname, Preis und Kontakt- oder Kaufweg mit dem Shop ab.", "Für die gehostete Variante fügst du die Domain im Pro-Dashboard hinzu. Rufe nach einem abgeschlossenen öffentlichen Scan den MCP-Endpunkt auf und prüfe mit get_pricing die gefundenen Preisangaben.", "Für die eigene Bereitstellung gib deinem Shopify- oder Webflow-Partner das freigeschaltete Kit. Klärt zuerst, welche öffentlichen Pfade und Header euer Setup unterstützt."],
  },
  "integration-wordpress": {
    title: "WordPress oder WooCommerce anbinden",
    summary: "Mit einer veröffentlichten WordPress-Seite oder einem WooCommerce-Produkt kannst du kostenlos starten. Der Bericht zeigt, welche Angaben Theme und Plugins bereits ausgeben. So weiß dein Webpartner, wo eine Ergänzung sinnvoll ist.",
    steps: ["Vergleiche die strukturierten Daten mit der sichtbaren Seite. Prüfe bereits vorhandene Produktdaten eines Plugins, bevor du weitere hinzufügst.", "Gib das freigeschaltete Kit an die Person weiter, die Theme und Webverzeichnis verwaltet. Sie kann die maschinenlesbaren Dateien auf einer Testseite prüfen.", "Öffne nach der Veröffentlichung die betroffenen Pfade und starte einen neuen Scan. Bei eingeschränkten Hostingrechten ist der gehostete Pro-Endpunkt eine weitere Möglichkeit."],
  },
  "integration-nextjs": {
    title: "Next.js oder Vercel anbinden",
    summary: "Starte mit einer veröffentlichten Next.js-Seite. In einem Preview-Deployment kann dein Entwickler das freigeschaltete Kit mit den bestehenden Routen und der verwendeten Next.js-Version testen.",
    steps: ["Lege die statischen Dateien gemäß AI_IDE_FIX_PROMPT.md im public-Verzeichnis der App ab.", "Prüfe die vorhandene Request-Verarbeitung und strukturierten Daten. Teste in derselben Vorschau die normale Seite und die maschinenlesbaren Antworten.", "Öffne nach dem Release die veröffentlichten Pfade, scanne die ursprüngliche URL erneut und vergleiche den Befund. Das gilt bei Vercel ebenso wie auf einem eigenen Host."],
  },
  "integration-kit-deploy": {
    title: "Das Headless Kit bereitstellen",
    summary: "Schalte den Bericht der geprüften Seite frei und lade sein ZIP mit zehn Dateien herunter. Gib es zusammen mit dem Berichtslink und dem Namen des Angebots, das Assistenten lesen sollen, an deinen Webpartner.",
    steps: ["AI_IDE_FIX_PROMPT.md enthält Angaben zum erkannten System, den Befunden und den Zielpfaden. Mit MANIFEST.sha256 lassen sich die Dateien prüfen.", "Prüft die generierten Angaben auf einer Testseite und gleicht sie mit vorhandenen strukturierten Daten und Crawler-Regeln ab.", "Öffne nach dem Release die neuen Pfade. Scanne dieselbe Seite erneut und prüfe die Änderung am ursprünglichen Befund."],
    snippetTitle: "Dateien und Prüfsummen im entpackten Kit",
  },
  "integration-hosted-mcp": {
    title: "Den gehosteten MCP-Endpunkt verbinden",
    summary: "Auf Pro hostet Parsory einen lesenden MCP-Endpunkt für deine überwachte Domain. Er verwendet den letzten abgeschlossenen öffentlichen Scan. Ein kompatibler Assistent kann Überblick, Preissignale und Abschnitte abrufen oder die gefundenen Inhalte durchsuchen.",
    steps: ["Füge die Domain im Pro-Dashboard hinzu und führe einen öffentlichen Scan durch.", "Öffne https://parsory.com/api/surface/<domain>/mcp im Browser. Hinterlege die angezeigte Endpunkt-Adresse in einem Client mit Unterstützung für Remote HTTP MCP und probiere get_overview aus.", "Für Aktionen im eigenen Parsory-Konto gibt es separat /api/mcp mit Pro-API-Schlüssel. Bewahre ihn in den Zugangsdaten-Einstellungen deines Clients auf."],
    snippetTitle: "Werkzeuge des öffentlichen MCP-Beispiels abrufen",
  },
  "integration-ci-api": {
    title: "Scans in der CI/CD-Pipeline anfordern",
    summary: "Mit Pro kannst du Scans in deiner CI/CD-Pipeline anfordern und die Ergebnisse auswerten. Der Schlüssel gehört in den geschützten Secret-Speicher deines CI-Systems.",
    steps: ["Erzeuge im Dashboard einen API-Schlüssel und kopiere ihn gleich nach dem Erstellen.", "Lege ihn als geschütztes Secret ab und sende die gewünschte URL per POST an /api/v1/scan.", "Die API-Dokumentation zeigt dir, wie du das Ergebnis abrufst und im Build auswertest."],
    snippetTitle: "Prüfung über die CI/CD-API anfordern",
  },
  "agency-custom-b2b": {
    title: "Mehr als fünf Domains betreuen",
    summary: "Pro Continuous umfasst bis zu fünf überwachte Domains für 18,95 € pro Monat. Für ein größeres Portfolio kannst du über das Supportformular anfragen, welche Möglichkeiten es für dein Team gibt.",
    steps: ["Wähle die Agenturkategorie und nenne die ungefähre Anzahl der Domains.", "Beschreibe, welche Projekte Hosting, Monitoring oder einen gemeinsamen Entwicklungsablauf benötigen."],
  },
  "privacy-gdpr-request": {
    title: "Datenauskunft und Löschung anfordern",
    summary: "Über das Supportformular für Datenschutz kannst du Auskunft zu deinen Kontodaten, eine Prüfung eines Berichts oder die Löschung anfordern. Die Datenschutzerklärung nennt die verarbeiteten Daten und die Kontaktwege.",
    steps: ["Wähle Datenschutz im Formular und nutze die E-Mail-Adresse deines Kontos. Bei einer Anfrage zu einem Scan hilft der Berichtslink.", "Wenn du zusätzlich eine Verlängerung von Pro stoppen möchtest, nutze die Kündigungsseite."],
  },
};

export const GERMAN_ACTION_LABELS: Readonly<Record<string, string>> = {
  "/": "Website kostenlos prüfen",
  "/pricing": "Tarife vergleichen",
  "/api-docs": "API-Dokumentation öffnen",
  "/api-docs#hosted-surfaces": "Gehostetes Beispiel ansehen",
  "/dashboard": "Dashboard öffnen",
  "/roadmap": "Öffentliche Roadmap ansehen",
  "/status": "Systemstatus prüfen",
  "/datenschutz": "Datenschutzerklärung lesen",
  "/impressum": "Impressum lesen",
  "/kuendigen": "Kündigungsseite öffnen",
  "/widerruf": "Widerrufsbelehrung lesen",
  "/support?topic=integration-hosted-mcp": "Gehosteten MCP-Endpunkt einrichten",
  "/support?topic=integration-kit-deploy": "Anleitung zum Kit öffnen",
  "/support?topic=product-scoring-10-checks": "Bewertung nachvollziehen",
};
