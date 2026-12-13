import Link from "next/link";
import { LEGAL_ENTITY, LEGAL_POLICY_VERSION } from "@/config/legal";

/* ========================================================================== */
/*  1. IMPRESSUM / LEGAL NOTICE (§ 5 DDG, § 18 Abs. 2 MStV, § 36 VSBG)         */
/* ========================================================================== */

export function ImpressumDe({ vatId }: { vatId: string | null }) {
  return (
    <>
      <section className="space-y-3">
        <h2>Angaben gemäß § 5 DDG (Digitale-Dienste-Gesetz)</h2>
        <div className="rounded-xl border border-white/[0.07] bg-[#101018] p-5 text-[14px] leading-relaxed">
          <p className="font-semibold text-[#F5F6FA]">
            {LEGAL_ENTITY.ownerName} &mdash; {LEGAL_ENTITY.productLine}
          </p>
          <p className="mt-1 text-[#9BA3B3]">Rechtsform: {LEGAL_ENTITY.legalFormDe}</p>
          <p className="mt-3 text-[#E6E9F5]">
            {LEGAL_ENTITY.street}
            <br />
            {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city}
            <br />
            {LEGAL_ENTITY.countryDe}
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2>Kontakt</h2>
        <ul className="space-y-1.5">
          <li>
            Telefon:{" "}
            <a href={LEGAL_ENTITY.phoneHref} className="font-mono">
              {LEGAL_ENTITY.phoneDisplay}
            </a>
          </li>
          <li>
            E-Mail:{" "}
            <a href={`mailto:${LEGAL_ENTITY.emailPrimary}`} className="font-mono">
              {LEGAL_ENTITY.emailPrimary}
            </a>{" "}
            (allgemeine Anfragen:{" "}
            <a href={`mailto:${LEGAL_ENTITY.emailSecondary}`} className="font-mono">
              {LEGAL_ENTITY.emailSecondary}
            </a>
            )
          </li>
          <li>
            Internet:{" "}
            <a href={LEGAL_ENTITY.websiteUrl} className="font-mono">
              {LEGAL_ENTITY.websiteUrl}
            </a>
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Umsatzsteuerrechtliche Angaben</h2>
        <p>
          <strong>{LEGAL_ENTITY.taxRegimeDe}:</strong> {LEGAL_ENTITY.vatNoticeDe}
        </p>
        {vatId && (
          <p>
            Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG:{" "}
            <code className="font-mono">{vatId}</code>
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
        <p>
          {LEGAL_ENTITY.ownerName}
          <br />
          {LEGAL_ENTITY.street}, {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city},{" "}
          {LEGAL_ENTITY.countryDe}
        </p>
      </section>

      <section className="space-y-3">
        <h2>Verbraucherstreitbeilegung gemäß § 36 VSBG</h2>
        <p>
          Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer
          Verbraucherschlichtungsstelle teilzunehmen.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Vertragskündigung (§ 312k BGB)</h2>
        <p>
          Laufende Abonnements (Pro Continuous) können jederzeit mit einem Klick ohne vorherigen
          Login über unsere Kündigungsseite beendet werden:{" "}
          <Link href="/kuendigen">Verträge hier kündigen</Link>.
        </p>
      </section>
    </>
  );
}

export function ImpressumEn({ vatId }: { vatId: string | null }) {
  return (
    <>
      <section className="space-y-3">
        <h2>Statutory Disclosures Pursuant to § 5 DDG (German Digital Services Act)</h2>
        <div className="rounded-xl border border-white/[0.07] bg-[#101018] p-5 text-[14px] leading-relaxed">
          <p className="font-semibold text-[#F5F6FA]">
            {LEGAL_ENTITY.ownerName} &mdash; {LEGAL_ENTITY.productLine}
          </p>
          <p className="mt-1 text-[#9BA3B3]">Legal form: {LEGAL_ENTITY.legalFormEn}</p>
          <p className="mt-3 text-[#E6E9F5]">
            {LEGAL_ENTITY.street}
            <br />
            {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city}
            <br />
            {LEGAL_ENTITY.countryEn}
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2>Direct Contact</h2>
        <ul className="space-y-1.5">
          <li>
            Phone:{" "}
            <a href={LEGAL_ENTITY.phoneHref} className="font-mono">
              {LEGAL_ENTITY.phoneDisplay}
            </a>
          </li>
          <li>
            Email:{" "}
            <a href={`mailto:${LEGAL_ENTITY.emailPrimary}`} className="font-mono">
              {LEGAL_ENTITY.emailPrimary}
            </a>{" "}
            (general inquiries:{" "}
            <a href={`mailto:${LEGAL_ENTITY.emailSecondary}`} className="font-mono">
              {LEGAL_ENTITY.emailSecondary}
            </a>
            )
          </li>
          <li>
            Website:{" "}
            <a href={LEGAL_ENTITY.websiteUrl} className="font-mono">
              {LEGAL_ENTITY.websiteUrl}
            </a>
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>VAT &amp; Tax Information</h2>
        <p>
          <strong>{LEGAL_ENTITY.taxRegimeEn}:</strong> {LEGAL_ENTITY.vatNoticeEn}
        </p>
        {vatId && (
          <p>
            VAT Identification Number pursuant to § 27a UStG:{" "}
            <code className="font-mono">{vatId}</code>
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2>Editorial Responsibility Pursuant to § 18 Abs. 2 MStV</h2>
        <p>
          {LEGAL_ENTITY.ownerName}
          <br />
          {LEGAL_ENTITY.street}, {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city},{" "}
          {LEGAL_ENTITY.countryEn}
        </p>
      </section>

      <section className="space-y-3">
        <h2>Consumer Dispute Resolution (§ 36 VSBG)</h2>
        <p>
          We are neither willing nor obliged to participate in dispute resolution proceedings before
          a consumer arbitration board.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Subscription Cancellation (§ 312k BGB)</h2>
        <p>
          Recurring subscriptions (Pro Continuous) can be canceled at any time without logging in
          via our dedicated cancellation page:{" "}
          <Link href="/cancel-subscription">Cancel Subscription</Link>.
        </p>
      </section>
    </>
  );
}

/* ========================================================================== */
/*  2. DATENSCHUTZERKLÄRUNG / PRIVACY POLICY (DSGVO + § 25 TDDDG)              */
/* ========================================================================== */

export function PrivacyDe() {
  return (
    <>
      <section className="space-y-3">
        <h2>1. Verantwortlicher (Art. 4 Nr. 7 DSGVO)</h2>
        <p>
          Verantwortlich für die Datenverarbeitung auf <strong>{LEGAL_ENTITY.domain}</strong> ist:
        </p>
        <p>
          {LEGAL_ENTITY.ownerName} ({LEGAL_ENTITY.legalFormDe})
          <br />
          {LEGAL_ENTITY.street}, {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city},{" "}
          {LEGAL_ENTITY.countryDe}
          <br />
          Telefon: <a href={LEGAL_ENTITY.phoneHref}>{LEGAL_ENTITY.phoneDisplay}</a> &middot; E-Mail:{" "}
          <a href={`mailto:${LEGAL_ENTITY.emailPrimary}`}>{LEGAL_ENTITY.emailPrimary}</a>
        </p>
      </section>

      <section className="space-y-3">
        <h2>2. Hosting, Auslieferung und Server-Logfiles</h2>
        <p>
          Beim Aufruf unserer Website verarbeitet unsere Server- und Edge-Infrastruktur technisch
          erforderliche Verbindungsdaten (IP-Adresse, Zeitstempel, aufgerufener Pfad, HTTP-Status,
          übertragene Datenmenge, Referrer und User-Agent), um die Sicherheit, Stabilität und
          Auslieferung der Anwendung zu gewährleisten.
        </p>
        <p>
          <strong>Rechtsgrundlage:</strong> Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an
          einem sicheren und fehlertoleranten Betrieb). Technische Zugriffsprotokolle werden
          rotierend kurzfristig vorgehalten und anschließend gelöscht, sofern keine
          sicherheitsrelevante Auswertung (z. B. Abwehr von Angriffen) erforderlich ist.
        </p>
        <p>
          <strong>Lokale Schriftarten (Zero-Leakage):</strong> Alle verwendeten Schriftarten (
          <code>Sora</code>, <code>Inter</code>, <code>JetBrains Mono</code>) werden ausschließlich
          lokal über unseren eigenen Server ausgeliefert. Beim Seitenaufruf erfolgen{" "}
          <strong>keine</strong> Verbindungen zu Google Fonts oder externen Font-CDNs.
        </p>
      </section>

      <section className="space-y-3">
        <h2>3. Passwortlose Anmeldung (6-stelliger E-Mail-Code) &amp; Versand über Resend</h2>
        <p>
          Für das Anlegen eines Kontos und den Login nutzen wir ein passwortloses Einmalcode-Verfahren
          (6-stelliger OTP-Code per E-Mail). Bei Anforderung speichern wir die eingegebene
          E-Mail-Adresse, einen kryptografischen HMAC-SHA-256-Hash des Einmalcodes (Gültigkeit: 10
          Minuten, max. 5 Fehlversuche) sowie bei erfolgreichem Login eine Sitzung mit SHA-256-Hash
          des Session-Tokens, IP-Adresse und User-Agent in unserer PostgreSQL-Datenbank.
        </p>
        <p>
          Für den Versand transaktionaler E-Mails (6-stellige Anmeldecodes, Eingangsbestätigungen
          für Support-Tickets sowie gesetzliche Eingangs- und Kündigungsbestätigungen nach § 312k
          BGB) setzen wir den Dienst{" "}
          <strong>Resend</strong> (Resend, Inc., USA) als Auftragsverarbeiter ein. Die
          Drittlandübermittlung stützt sich auf EU-Standardvertragsklauseln (SCC) bzw. das
          EU-U.S. Data Privacy Framework (DPF).
        </p>
        <p>
          <strong>Rechtsgrundlage:</strong> Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung bzw.
          vorvertragliche Kontobereitstellung) sowie Art. 6 Abs. 1 lit. c DSGVO für gesetzliche
          Bestätigungspflichten.
        </p>
      </section>

      <section className="space-y-3">
        <h2>4. URL-Scanner, Zielseiten-Analyse &amp; Missbrauchsschutz (Rate-Limiting)</h2>
        <p>
          Wenn Sie eine öffentlich erreichbare URL zur Agentic-Web-Analyse einreichen, ruft unser
          isolierter Playwright-Worker ausschließlich öffentlich zugängliche Ressourcen dieser
          Zielseite über HTTP/HTTPS (Ports 80/443) ab: Roh-HTML, gerendertes DOM, HTTP-Header,{" "}
          <code>robots.txt</code>, <code>/llms.txt</code>, <code>/sitemap.xml</code>, strukturierte
          Schema.org-Metadaten und Textauszüge. Private Netzwerke und interne IP-Bereiche werden
          technisch strikt blockiert (SSRF-Schutz).
        </p>
        <p>
          <strong>Speicherdauer &amp; Caching:</strong> Zur Beschleunigung wiederholter Abfragen
          speichern wir öffentliche Analyse-Referenzen für bis zu 24 Stunden in unserem
          Redis-Cache. Abgeschlossene Scan-Berichte verbleiben in der PostgreSQL-Datenbank, damit
          Permalinks (<code>/scan/…</code>, <code>/domain/…</code>), dynamische SVG-Badges und Ihr
          Verlauf im Dashboard abrufbar bleiben.
        </p>
        <p>
          <strong>IP-basiertes Rate-Limiting:</strong> Zum Schutz vor automatisiertem Missbrauch
          und DoS-Angriffen speichern wir kurzfristige Zähler pro IP-Adresse bzw. Nutzerkonto/API-Key
          in Redis (Standard-Zeitfenster: 10 Minuten bzw. 1 Stunde; automatische Löschung nach
          Ablauf der TTL).
        </p>
        <p>
          <strong>Rechtsgrundlage:</strong> Art. 6 Abs. 1 lit. b DSGVO (Durchführung des
          angeforderten Scans) und Art. 6 Abs. 1 lit. f DSGVO (Schutz vor Missbrauch und
          Systemüberlastung).
        </p>
      </section>

      <section className="space-y-3">
        <h2>5. Zahlungsabwicklung, Rechnungsstellung &amp; Abonnement-Verwaltung (Stripe)</h2>
        <p>
          Für kostenpflichtige Pakete (<em>Headless Kit Pass</em> sowie <em>Pro Continuous</em>)
          nutzen wir den Zahlungsdienstleister <strong>Stripe</strong> (Stripe Payments Europe,
          Ltd., 1 Grand Canal Street Lower, Grand Canal Dock, Dublin, D02 H210, Irland; bzw. Stripe,
          Inc., USA). Im Rahmen von Stripe Checkout und dem Kundenportal werden Zahlungs-,
          Rechnungs- und Transaktionsdaten direkt durch Stripe verarbeitet. Wir selbst speichern
          keine vollständigen Kreditkartendaten, sondern lediglich Stripe-Referenzen (Kunden-ID,
          Abonnement-ID, Status, Laufzeitende), erworbene Scan-Credits sowie den gesetzlichen
          Nachweis Ihrer Einwilligung in die vorzeitige Vertragsausführung nach § 356 Abs. 4/5 BGB
          (Zeitstempel, Policy-Version, IP-Adresse, User-Agent).
        </p>
        <p>
          <strong>Rechtsgrundlage &amp; Aufbewahrung:</strong> Art. 6 Abs. 1 lit. b DSGVO
          (Vertragserfüllung) sowie Art. 6 Abs. 1 lit. c DSGVO i. V. m. steuer- und
          handelsrechtlichen Aufbewahrungspflichten nach § 147 AO und § 257 HGB (gesetzliche
          Aufbewahrungsfrist für Rechnungen und Buchungsbelege: 8 bzw. 10 Jahre).
        </p>
      </section>

      <section className="space-y-3">
        <h2>6. Endgerätespeicher &amp; Cookies (§ 25 TDDDG)</h2>
        <p>
          Wir setzen <strong>keine</strong> Werbe-, Tracking- oder Drittanbieter-Cookies und keine
          Analyse-Pixel ein. Ausschließlich technisch unbedingt erforderliche First-Party-Cookies
          kommen zum Einsatz (§ 25 Abs. 2 Nr. 2 TDDDG — einwilligungsfrei):
        </p>
        <ul className="space-y-1.5">
          <li>
            <code>parsory_session</code> (HttpOnly, SameSite=Lax, Laufzeit 30 Tage): Authentifizierte
            Anmeldesitzung nach OTP-Verifizierung.
          </li>
          <li>
            <code>parsory_anon_token</code> (HttpOnly, SameSite=Lax, Laufzeit 30 Tage): Zuordnung
            anonymer Scans zu Ihrer Browsersitzung sowie nahtlose Übernahme nach späterem Login.
          </li>
          <li>
            <code>parsory_preview_access</code> (HttpOnly, SameSite=Lax, ausschließlich während
            eines aktivierten Private-Preview-Modus): Temporärer Zugangs-Nachweis für freigeschaltete
            Preview-Nutzerinnen und -Nutzer.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>7. Support-Center, Self-Service-Assistent &amp; Kontaktanfragen</h2>
        <p>
          Unser interaktiver Self-Service-Assistent auf <Link href="/support">/support</Link>{" "}
          arbeitet vollständig deterministisch auf einer lokalen Wissensbasis; Ihre dort eingegebenen
          Suchbegriffe werden <strong>nicht</strong> an externe KI- oder LLM-Drittanbieter
          übertragen.
        </p>
        <p>
          Wenn Sie über das Support-Formular ein Ticket einreichen oder uns per E-Mail (
          <code>{LEGAL_ENTITY.emailPrimary}</code>, <code>{LEGAL_ENTITY.emailSupport}</code>,{" "}
          <code>{LEGAL_ENTITY.emailSecondary}</code>) kontaktieren, verarbeiten wir Ihre
          E-Mail-Adresse, Kategorie, Betreff, Nachricht, optionale Domain-/Scan-Referenzen sowie
          IP-Adresse und User-Agent in unserer PostgreSQL-Datenbank (<code>support_tickets</code>)
          und versenden eine automatische Eingangsbestätigung über Resend. Wenn Sie beim Einreichen
          angemeldet sind, fügen wir der internen Ticket-Benachrichtigung datensparsam den zur
          Bearbeitung erforderlichen Bearbeitungskontext Ihres Kontos bei (Tarif-, Abo- und
          Unlock-Status, Stripe-Referenz, letzte Checkouts, Diagnose-/Fehlerdaten betroffener und
          aktueller Scans, Referenzen früherer Tickets, ggf. Kündigungsstatus, letzte
          Assistenten-Frage, Herkunftsseite sowie eine grobe Browser-/Betriebssystem-Angabe).
          IP-Adressen und vollständige User-Agent-Strings werden ausschließlich zur
          Missbrauchsabwehr in PostgreSQL gespeichert und <strong>nicht</strong> per E-Mail
          übertragen; bei nicht angemeldeten Gast-Anfragen werden keine fremden Konto- oder
          Abrechnungsdaten per E-Mail angehängt. Zum Schutz vor Spam und Missbrauch greift ein
          kurzfristiges Redis-Rate-Limiting (15 Minuten TTL).
        </p>
        <p>
          <strong>E-Mail-Postfachbetrieb &amp; Drittlandtransfer (Purelymail):</strong> Für den
          Empfang, die Weiterleitung und die Beantwortung eingehender E-Mails an{" "}
          <code>{LEGAL_ENTITY.emailPrimary}</code>, <code>{LEGAL_ENTITY.emailSupport}</code> und{" "}
          <code>{LEGAL_ENTITY.emailSecondary}</code> (einschließlich interner
          Ticket-Benachrichtigungen) nutzen wir den E-Mail-Hosting-Dienst{" "}
          <strong>Purelymail</strong> (Purelymail LLC, USA). Purelymail LLC ist nicht unter dem
          EU-U.S. Data Privacy Framework zertifiziert; die Verarbeitung erfolgt in den USA ohne
          Angemessenheitsbeschluss der EU-Kommission und ohne Standardvertragsklauseln (mögliche
          Risiken: Zugriff durch US-Behörden zu Kontroll- und Überwachungszwecken ohne
          gleichwertige EU-Rechtsschutzmöglichkeiten). Die Übermittlung erfolgt bei von Ihnen
          initiierten vertragsbezogenen oder vorvertraglichen Anfragen gemäß{" "}
          <strong>Art. 49 Abs. 1 lit. b DSGVO</strong> (erforderlich zur Durchführung
          vorvertraglicher Maßnahmen bzw. zur Vertragserfüllung) bzw. auf Grundlage Ihrer
          ausdrücklichen, vorab eingeholten Einwilligung beim Absenden des Support-Formulars (
          <strong>Art. 49 Abs. 1 lit. a DSGVO</strong>; jederzeit mit Wirkung für die Zukunft
          widerrufbar gemäß Art. 7 Abs. 3 DSGVO). Für sensible Anfragen ohne E-Mail-Übermittlung
          steht Ihnen alternativ jederzeit der Postweg gemäß unserem{" "}
          <Link href="/impressum">Impressum</Link> offen.
        </p>
        <p>
          <strong>Rechtsgrundlage &amp; Speicherdauer:</strong> Art. 6 Abs. 1 lit. b DSGVO
          (Vertragserfüllung bzw. vorvertragliche Anfragen) sowie Art. 6 Abs. 1 lit. f DSGVO
          (effiziente Bearbeitung und Missbrauchsabwehr). Support-Tickets werden gelöscht, sobald sie
          für die Bearbeitung nicht mehr erforderlich sind und keine gesetzlichen
          Aufbewahrungspflichten (§ 147 AO, § 257 HGB) entgegenstehen.
        </p>
      </section>

      <section className="space-y-3">
        <h2>8. Ihre Rechte als betroffene Person &amp; Beschwerderecht</h2>
        <p>Sie haben nach der DSGVO jederzeit das Recht auf:</p>
        <ul className="space-y-1">
          <li>Auskunft über Ihre gespeicherten Daten (Art. 15 DSGVO),</li>
          <li>Berichtigung unrichtiger Daten (Art. 16 DSGVO),</li>
          <li>Löschung bzw. Einschränkung der Verarbeitung (Art. 17, 18 DSGVO),</li>
          <li>Datenübertragbarkeit (Art. 20 DSGVO),</li>
          <li>Widerspruch gegen Verarbeitungen nach Art. 6 Abs. 1 lit. f DSGVO (Art. 21 DSGVO),</li>
          <li>Widerruf einer erteilten Einwilligung mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO).</li>
        </ul>
        <p>
          Zudem steht Ihnen gemäß Art. 77 DSGVO das Recht zu, sich bei einer
          Datenschutz-Aufsichtsbehörde zu beschweren. Die für uns zuständige Behörde ist:
        </p>
        <p>
          <strong>{LEGAL_ENTITY.supervisoryAuthority.name}</strong>
          <br />
          {LEGAL_ENTITY.supervisoryAuthority.street}, {LEGAL_ENTITY.supervisoryAuthority.postalCity},{" "}
          {LEGAL_ENTITY.supervisoryAuthority.country}
          <br />
          <a
            href={LEGAL_ENTITY.supervisoryAuthority.website}
            target="_blank"
            rel="noopener noreferrer"
          >
            {LEGAL_ENTITY.supervisoryAuthority.website}
          </a>
        </p>
      </section>
    </>
  );
}

export function PrivacyEn() {
  return (
    <>
      <section className="space-y-3">
        <h2>1. Data Controller (Art. 4(7) GDPR)</h2>
        <p>
          The controller responsible for data processing on <strong>{LEGAL_ENTITY.domain}</strong>{" "}
          is:
        </p>
        <p>
          {LEGAL_ENTITY.ownerName} ({LEGAL_ENTITY.legalFormEn})
          <br />
          {LEGAL_ENTITY.street}, {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city},{" "}
          {LEGAL_ENTITY.countryEn}
          <br />
          Phone: <a href={LEGAL_ENTITY.phoneHref}>{LEGAL_ENTITY.phoneDisplay}</a> &middot; Email:{" "}
          <a href={`mailto:${LEGAL_ENTITY.emailPrimary}`}>{LEGAL_ENTITY.emailPrimary}</a>
        </p>
      </section>

      <section className="space-y-3">
        <h2>2. Hosting, Edge Delivery &amp; Server Logs</h2>
        <p>
          When you access our website, our hosting and edge infrastructure processes technically
          required connection data (IP address, timestamp, requested path, HTTP status, bytes
          transferred, referrer, and user agent) to keep the service secure and reliable (Art.
          6(1)(f) GDPR). Logs are rotated and deleted promptly unless required for security incident
          investigation.
        </p>
        <p>
          <strong>100% Local Font Self-Hosting:</strong> All typography assets (<code>Sora</code>,{" "}
          <code>Inter</code>, <code>JetBrains Mono</code>) are bundled and served strictly from our
          own origin. Zero requests are sent to Google Fonts or third-party font CDNs.
        </p>
      </section>

      <section className="space-y-3">
        <h2>3. Passwordless OTP Authentication &amp; Transactional Email (Resend)</h2>
        <p>
          Account sign-in uses passwordless 6-digit email verification codes. We store your email
          address, an HMAC-SHA-256 hash of the verification code (10-minute expiry, max 5 attempts),
          and upon sign-in a session record containing a SHA-256 hash of the session token, IP
          address, and user agent in PostgreSQL (Art. 6(1)(b) GDPR).
        </p>
        <p>
          Transactional emails (6-digit sign-in codes, support ticket confirmations, and statutory
          cancellation confirmations under § 312k BGB) are delivered via <strong>Resend</strong>{" "}
          (Resend, Inc., USA) under EU
          Standard Contractual Clauses (SCCs) / EU-U.S. Data Privacy Framework safeguards.
        </p>
      </section>

      <section className="space-y-3">
        <h2>4. URL Scanner Processing, Report Storage &amp; Rate Limiting</h2>
        <p>
          When you submit a public URL for Agentic Web analysis, our sandboxed Playwright worker
          fetches only publicly accessible HTTP/HTTPS resources (ports 80/443): raw HTML, rendered
          DOM, HTTP headers, <code>robots.txt</code>, <code>/llms.txt</code>,{" "}
          <code>/sitemap.xml</code>, Schema.org JSON-LD, and readable text excerpts. Private
          networks and internal IP ranges are strictly blocked by our SSRF shield.
        </p>
        <p>
          Public scan references are cached in Redis for up to 24 hours; completed scan reports are
          stored in PostgreSQL so report links, SVG badges, and dashboard history continue to work.
          Short-lived IP / account / API-key counters are stored in Redis to prevent abuse (Art.
          6(1)(b) &amp; (f) GDPR).
        </p>
      </section>

      <section className="space-y-3">
        <h2>5. Payment Processing &amp; Invoicing (Stripe)</h2>
        <p>
          Paid purchases (<em>Headless Kit Pass</em> and <em>Pro Continuous</em>) are processed via{" "}
          <strong>Stripe</strong> (Stripe Payments Europe, Ltd., Dublin, Ireland / Stripe, Inc.,
          USA). We never store full payment card numbers; we retain only Stripe customer/subscription
          IDs, credit balances, subscription status, and the statutory digital-execution withdrawal
          consent audit record (§ 356(4)/(5) BGB: timestamp, policy version, IP, user agent).
          Invoices and accounting records are retained for 8–10 years as required by German tax and
          commercial law (<code>§ 147 AO</code>, <code>§ 257 HGB</code>; Art. 6(1)(b) &amp; (c)
          GDPR).
        </p>
      </section>

      <section className="space-y-3">
        <h2>6. Strictly Necessary Cookies (§ 25 TDDDG)</h2>
        <p>
          We do <strong>not</strong> deploy advertising trackers, third-party analytics pixels, or
          cross-site cookies. Only strictly necessary first-party cookies are set pursuant to{" "}
          <code>§ 25 Abs. 2 Nr. 2 TDDDG</code>:
        </p>
        <ul className="space-y-1.5">
          <li>
            <code>parsory_session</code> (HttpOnly, SameSite=Lax, 30 days): Authenticated session.
          </li>
          <li>
            <code>parsory_anon_token</code> (HttpOnly, SameSite=Lax, 30 days): Associates anonymous
            teaser scans with your session and claims them upon sign-in.
          </li>
          <li>
            <code>parsory_preview_access</code> (HttpOnly, SameSite=Lax, only while the invite-only
            Private Preview gate is enabled): Temporary access grant for verified preview accounts.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>7. Support Center, Self-Service Assistant &amp; Tickets</h2>
        <p>
          Our interactive Self-Service Assistant on <Link href="/support">/support</Link> runs
          strictly deterministically against a local knowledge base — queries entered into the
          assistant are <strong>never</strong> transmitted to external AI or LLM providers.
        </p>
        <p>
          When you escalate a structured support ticket or contact us via email (
          <code>{LEGAL_ENTITY.emailPrimary}</code>, <code>{LEGAL_ENTITY.emailSupport}</code>,{" "}
          <code>{LEGAL_ENTITY.emailSecondary}</code>), we store your email address, category,
          subject, message, optional domain/scan references, IP address, and user agent in
          PostgreSQL (<code>support_tickets</code>) and dispatch an automated receipt via Resend,
          protected by short-lived Redis rate limits (Art. 6(1)(b) &amp; (f) GDPR). When you submit
          a ticket while signed in, our internal ticket alert also includes data-minimized context
          from your own account strictly needed to resolve your request (plan, subscription, and
          unlock status, Stripe reference, recent checkouts, scan diagnostics/errors, prior ticket
          references, cancellation status if any, last assistant query, source page, and a coarse
          browser/OS label). Raw IP addresses and full User-Agent strings stay exclusively in
          PostgreSQL for abuse defense and are <strong>never</strong> sent by email; unauthenticated
          guest submissions never attach third-party account or billing details to emails. Tickets
          are erased once no longer required unless statutory retention rules (<code>§ 147 AO</code>,{" "}
          <code>§ 257 HGB</code>) apply.
        </p>
        <p>
          <strong>Mailbox Hosting &amp; Third-Country Transfer (Purelymail):</strong> Inbound and
          outbound mailbox hosting and routing for <code>{LEGAL_ENTITY.emailPrimary}</code>,{" "}
          <code>{LEGAL_ENTITY.emailSupport}</code>, and <code>{LEGAL_ENTITY.emailSecondary}</code>{" "}
          (including internal ticket alerts) are operated via <strong>Purelymail</strong>{" "}
          (Purelymail LLC, USA). Purelymail LLC is not certified under the EU-U.S. Data Privacy
          Framework and processes email in the United States without an EU Commission adequacy
          decision or Standard Contractual Clauses (possible risks include access by US authorities
          for oversight/surveillance without equivalent EU judicial remedies). For user-initiated
          contractual or pre-contractual inquiries, this transfer relies on{" "}
          <strong>Art. 49(1)(b) GDPR</strong> (necessary for contract performance or
          pre-contractual steps), or on your express, informed consent via the mandatory checkbox
          when submitting the support form (<strong>Art. 49(1)(a) GDPR</strong>; revocable anytime
          for the future under Art. 7(3) GDPR). If you prefer to avoid email transmission for
          sensitive inquiries, you may contact us by postal mail at the address in our{" "}
          <Link href="/legal-notice">Legal Notice</Link>.
        </p>
      </section>

      <section className="space-y-3">
        <h2>8. Your GDPR Rights &amp; Supervisory Authority</h2>
        <p>
          You have the right to access (Art. 15), rectification (Art. 16), erasure (Art. 17),
          restriction (Art. 18), data portability (Art. 20), objection (Art. 21), withdrawal of
          consent (Art. 7(3)), and to lodge a complaint with a supervisory authority (Art. 77 GDPR),
          specifically:
        </p>
        <p>
          <strong>{LEGAL_ENTITY.supervisoryAuthority.name}</strong>
          <br />
          {LEGAL_ENTITY.supervisoryAuthority.street}, {LEGAL_ENTITY.supervisoryAuthority.postalCity},{" "}
          {LEGAL_ENTITY.supervisoryAuthority.country}
        </p>
      </section>
    </>
  );
}

/* ========================================================================== */
/*  3. AGB / TERMS OF SERVICE                                                  */
/* ========================================================================== */

export function TermsDe() {
  return (
    <>
      <section className="space-y-3">
        <h2>1. Geltungsbereich und Leistungsbeschreibung</h2>
        <p>
          Diese Allgemeinen Geschäftsbedingungen (AGB, Fassung {LEGAL_POLICY_VERSION}) gelten für alle
          Verträge zwischen <strong>{LEGAL_ENTITY.ownerName}</strong> ({LEGAL_ENTITY.legalFormDe},{" "}
          {LEGAL_ENTITY.street}, {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city}, nachfolgend
          „Parsory“) und den Nutzerinnen und Nutzern der Web-Plattform{" "}
          <strong>{LEGAL_ENTITY.domain}</strong>.
        </p>
        <p>
          Parsory stellt eine automatisierte Diagnose-Plattform für das Agentic Web bereit, die
          öffentlich erreichbare Webseiten hinsichtlich Maschinenlesbarkeit, SSR-Retention,
          AI-Crawler-Richtlinien, semantischer DOM-Struktur, Schema.org-Entitäten sowie
          generierbarer Headless Transformation Kits (<code>llms.txt</code>, JSON-LD,{" "}
          <code>robots.txt</code>-Patches, Middleware-/MCP-Artefakte und AI-IDE-Prompts) analysiert.
        </p>
      </section>

      <section className="space-y-3">
        <h2>2. Tarife, Credits und Abonnement-Laufzeiten</h2>
        <ul className="space-y-2">
          <li>
            <strong>Free Tier (0,00 €):</strong> Kostenloser öffentlicher Sofort-Scan mit
            Readability-Score und zentralen Befunden (IP-Rate-Limiting, kein Login für den
            Erst-Scan erforderlich).
          </li>
          <li>
            <strong>Headless Kit Pass (8,99 € Einmalzahlung):</strong> Schaltet{" "}
            <strong>3 Report-Freischaltungen (Credits)</strong>{" "}
            auf Ihrem Konto frei. Jeder Credit schaltet einen vollständigen Diagnosebericht samt
            host-agnostischem 10-Datei Headless Transformation Kit ZIP (<code>llms.txt</code>,{" "}
            <code>llms-full.txt</code>, <code>well-known-mcp-server-card.json</code>,{" "}
            <code>well-known-api-catalog.json</code>, <code>mcp-server-starter.ts</code>,{" "}
            <code>markdown-middleware.ts</code>, <code>schema-org.jsonld</code>,{" "}
            <code>robots-ai-patch.txt</code>, <code>AI_IDE_FIX_PROMPT.md</code>,{" "}
            <code>MANIFEST.sha256</code>) dauerhaft frei. Kein Abonnement, keine automatische
            Verlängerung.
          </li>
          <li>
            <strong>Pro Continuous (18,95 € / Monat):</strong> Monatliches Abonnement mit
            unbegrenzten Deep-Scans, Headless-Kit-Downloads, bis zu <strong>5 überwachten Domains</strong>{" "}
            (wöchentliches Drift-Monitoring inkl. gehosteter Live-MCP-Surface unter{" "}
            <code>/api/surface/&lt;domain&gt;/mcp</code>, <code>llms.txt</code> &amp; Server Card),
            programmatischem CI/CD-API-Zugang sowie Pro Remote MCP Server (<code>POST /api/mcp</code>).
            Das Abonnement läuft auf unbestimmte Zeit im monatlichen Abrechnungszyklus und ist jederzeit
            zum Ende des laufenden Abrechnungszeitraums kündbar — sowohl über das
            Stripe-Kundenportal im Dashboard als auch ohne Login über unseren gesetzlichen
            Kündigungsbutton unter <Link href="/kuendigen">/kuendigen</Link> (§ 312k BGB).
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>3. Preise, § 19 UStG und elektronische Rechnungsstellung</h2>
        <p>
          Alle angegebenen Preise sind Gesamtpreise (Endpreise) in Euro.{" "}
          <strong>{LEGAL_ENTITY.vatNoticeDe}</strong> Die Zahlungsabwicklung und automatische
          Rechnungsstellung erfolgen über Stripe. Sie stimmen der elektronischen Übermittlung von
          Rechnungen (z. B. als PDF per E-Mail oder im Stripe-Kundenportal) zu.
        </p>
      </section>

      <section className="space-y-3">
        <h2>4. Konto-Zugang, zulässige Nutzung und Berechtigungszusicherung (Scanner-Regeln)</h2>
        <p>
          Der Kontozugang erfolgt über passwortlose 6-stellige E-Mail-Codes. Zugangsdaten und
          API-Schlüssel sind vertraulich zu behandeln.
        </p>
        <p>
          <strong>Zulässige Nutzung &amp; Freistellung:</strong> Sie sichern ausdrücklich zu, über
          Parsory ausschließlich öffentlich frei erreichbare URLs oder solche Domains zu scannen,
          deren Eigentümer Sie sind bzw. für deren technische Prüfung Sie über eine wirksame
          Berechtigung verfügen. Streng untersagt sind insbesondere:
        </p>
        <ul className="space-y-1">
          <li>
            jeder Versuch, private Netzwerke, Intranets, Cloud-Metadaten-Endpunkte oder interne
            Ports zu erreichen,
          </li>
          <li>
            das Umgehen von Authentifizierungen, Paywalls, Zugriffsbeschränkungen oder Rate-Limits,
          </li>
          <li>
            die Nutzung von Parsory für Last-, Stress- oder Denial-of-Service-Angriffe gegen
            Infrastrukturen Dritter.
          </li>
        </ul>
        <p>
          Bei schuldhaftem Verstoß sind wir berechtigt, betroffene Konten oder API-Schlüssel
          vorübergehend oder dauerhaft zu sperren.
        </p>
      </section>

      <section className="space-y-3">
        <h2>5. Verfügbarkeit, Service-Level-Ziel &amp; Gewährleistung (§§ 327 ff. BGB)</h2>
        <p>
          <strong>Verfügbarkeit:</strong> Wir betreiben Parsory mit einer angestrebten
          Verfügbarkeit von <strong>99,0 % im Jahresmittel</strong> (gemessen am Live-Status unter{" "}
          <Link href="/status">/status</Link>). Hiervon ausgenommen sind angekündigte
          Wartungsfenster, sicherheitskritische Updates sowie Störungen, die außerhalb unseres
          Einflussbereichs liegen (insbesondere höhere Gewalt oder Ausfälle vorgelagerter
          Drittanbieter wie Cloudflare, Stripe, Resend oder der jeweils gescannten Ziel-Server).
          Eine verschuldensunabhängige Garantie oder Vertragsstrafe wird nicht vereinbart.
        </p>
        <p>
          <strong>Gewährleistung (Mängelhaftung):</strong> Für Verbraucher gelten die gesetzlichen
          Vorschriften zur Mängelhaftung und Aktualisierungspflicht für digitale Produkte (
          <strong>§§ 327–327u BGB</strong>). Gegenüber Unternehmern (§ 14 BGB) beträgt die
          Verjährungsfrist für Mängelansprüche 12 Monate ab Bereitstellung; wir leisten zunächst
          Nacherfüllung nach unserer Wahl.
        </p>
        <p>
          <strong>Prüfpflicht für generierte Dateien:</strong> Alle durch Parsory erzeugten
          Headless-Kit-Artefakte (insbesondere <code>llms.txt</code>, <code>schema-org.jsonld</code>,{" "}
          <code>robots-ai-patch.txt</code>, <code>AI_IDE_FIX_PROMPT.md</code> sowie
          Middleware-/MCP-Dateien) werden mit kryptografischen SHA-256-Prüfsummen (
          <code>MANIFEST.sha256</code>) bereitgestellt. Sie dienen als technische
          Implementierungsvorlagen und sind vor dem Einsatz in produktiven Kundenumgebungen
          eigenverantwortlich in einer Test-/Staging-Umgebung zu prüfen.
        </p>
      </section>

      <section className="space-y-3">
        <h2>6. Haftungsbeschränkung und technischer Diagnose-Hinweis</h2>
        <p>
          Wir haften unbeschränkt für Schäden aus der Verletzung des Lebens, des Körpers oder der
          Gesundheit, bei Vorsatz und grober Fahrlässigkeit, bei arglistigem Verschweigen eines
          Mangels sowie nach den zwingenden Vorschriften des Produkthaftungsgesetzes (ProdHaftG).
        </p>
        <p>
          Bei <strong>leichter Fahrlässigkeit</strong> haften wir ausschließlich bei Verletzung
          wesentlicher Vertragspflichten (<em>Kardinalpflichten</em>), deren Erfüllung die
          ordnungsgemäße Durchführung des Vertrags überhaupt erst ermöglicht und auf deren
          Einhaltung Sie regelmäßig vertrauen dürfen. In diesem Fall ist die Haftung auf den
          vertragstypischen, vorhersehbaren Schaden begrenzt. Im Übrigen ist eine Haftung für leichte
          Fahrlässigkeit ausgeschlossen.
        </p>
        <p>
          <strong>Technischer Hinweis:</strong> Automatisierte Agent-Readability-Scores, generierte{" "}
          <code>llms.txt</code>-Dateien, JSON-LD-Vorschläge und Fix-Prompts stellen technische
          Diagnose- und Optimierungshilfen dar. Sie begründen weder eine Erfolgsgarantie für
          Rankings, Zitierungen oder Traffic in Drittsystemen (z. B. ChatGPT, Claude, Perplexity,
          Google) noch ersetzen sie eine rechtliche Prüfung der gescannten Ziel-Website.
        </p>
      </section>

      <section className="space-y-3">
        <h2>7. Widerrufsrecht für Verbraucher</h2>
        <p>
          Verbrauchern steht grundsätzlich ein gesetzliches Widerrufsrecht zu. Einzelheiten sowie die
          Voraussetzungen für das vorzeitige Erlöschen bei sofortiger Bereitstellung digitaler
          Inhalte/Dienstleistungen (§ 356 Abs. 4 &amp; Abs. 5 BGB) entnehmen Sie bitte unserer{" "}
          <Link href="/widerruf">Widerrufsbelehrung</Link>.
        </p>
      </section>

      <section className="space-y-3">
        <h2>8. Anwendbares Recht, Gerichtsstand und Streitbeilegung (§ 36 VSBG)</h2>
        <p>
          Es gilt das Recht der Bundesrepublik Deutschland unter Ausschluss des UN-Kaufrechts
          (CISG). Bei Verbrauchern mit gewöhnlichem Aufenthalt in einem anderen EU-Mitgliedstaat
          bleiben zwingende Verbraucherschutzvorschriften dieses Staates unberührt (Art. 6
          Rom-I-VO).
        </p>
        <p>
          Sofern Sie Kaufmann im Sinne des HGB, juristische Person des öffentlichen Rechts oder
          öffentlich-rechtliches Sondervermögen sind, ist ausschließlicher Gerichtsstand für alle
          Streitigkeiten aus diesem Vertrag <strong>Berlin</strong>.
        </p>
        <p>
          Hinweis nach § 36 VSBG: Wir sind nicht bereit und nicht verpflichtet, an
          Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
        </p>
      </section>
    </>
  );
}

export function TermsEn() {
  return (
    <>
      <section className="space-y-3">
        <h2>1. Scope &amp; Service Description</h2>
        <p>
          These Terms of Service (version {LEGAL_POLICY_VERSION}) govern all contracts between{" "}
          <strong>{LEGAL_ENTITY.ownerName}</strong> ({LEGAL_ENTITY.legalFormEn},{" "}
          {LEGAL_ENTITY.street}, {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city},{" "}
          {LEGAL_ENTITY.countryEn}; &ldquo;Parsory&rdquo;) and users of{" "}
          <strong>{LEGAL_ENTITY.domain}</strong>.
        </p>
        <p>
          Parsory provides an automated Agentic Web &amp; sensory readiness diagnostic platform
          measuring SSR retention, AI crawler rules, semantic DOM structure, Schema.org entities,
          and generating actionable Headless Transformation Kits (<code>llms.txt</code>, JSON-LD,{" "}
          <code>robots.txt</code> patches, middleware/MCP artifacts, and AI-IDE repair prompts).
        </p>
      </section>

      <section className="space-y-3">
        <h2>2. Plans, Credits &amp; Subscription Terms</h2>
        <ul className="space-y-2">
          <li>
            <strong>Free Tier (0.00 €):</strong> Instant public URL readiness score and core surface
            findings (IP rate-limited, no login required for initial teaser scan).
          </li>
          <li>
            <strong>Headless Kit Pass (8.99 € one-time payment):</strong> Grants{" "}
            <strong>3 report unlocks (credits)</strong> on your account to unlock full diagnostic reports,
            remediation prompts, and 10-file host-agnostic Headless Transformation Kit ZIP downloads.
            One-time purchase; no recurring subscription.
          </li>
          <li>
            <strong>Pro Continuous (18.95 € / month):</strong> Monthly recurring subscription with
            unlimited deep scans, Headless Kit downloads, up to <strong>5 monitored domains</strong>{" "}
            (weekly drift monitoring including Hosted Live MCP Surfaces at{" "}
            <code>/api/surface/&lt;domain&gt;/mcp</code>, hosted <code>llms.txt</code> &amp; Server
            Card), programmatic CI/CD API access, and Pro Remote MCP Server (
            <code>POST /api/mcp</code>). Cancellable at any time
            effective at the end of the current billing period via the Stripe Customer Portal or
            without logging in at <Link href="/cancel-subscription">/cancel-subscription</Link> (§
            312k BGB).
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>3. Pricing, § 19 UStG &amp; Electronic Invoicing</h2>
        <p>
          All prices are final prices in EUR. <strong>{LEGAL_ENTITY.vatNoticeEn}</strong> Payments
          and sequential electronic invoices are processed via Stripe. You consent to receiving
          invoices electronically.
        </p>
      </section>

      <section className="space-y-3">
        <h2>4. Acceptable Scanning Use &amp; Authorization Warranty</h2>
        <p>
          You warrant that you only submit publicly reachable URLs or domains that you own or are
          explicitly authorized to test. You must not attempt to scan private/intranet targets,
          bypass authentication/paywalls/rate limits, or use Parsory to conduct DoS or load attacks
          against third-party infrastructure.
        </p>
      </section>

      <section className="space-y-3">
        <h2>5. Service Availability Target &amp; Digital Product Warranty (§§ 327 ff. BGB)</h2>
        <p>
          <strong>Availability:</strong> Parsory targets an annual average service availability of{" "}
          <strong>99.0%</strong> (live telemetry at <Link href="/status">/status</Link>), excluding
          scheduled maintenance windows, security patches, force majeure, and upstream third-party
          outages (e.g., Cloudflare, Stripe, Resend, or scanned target hosts). No strict liquidated
          damages SLA applies to self-serve plans.
        </p>
        <p>
          <strong>Statutory Warranty:</strong> Consumers retain full statutory warranty and update
          rights for digital products under <strong>§§ 327–327u BGB</strong>. For business customers
          (<em>Unternehmer</em>, § 14 BGB), warranty claims expire after 12 months and follow
          subsequent performance (<em>Nacherfüllung</em>).
        </p>
        <p>
          <strong>Review Duty for Generated Artifacts:</strong> Generated Headless Transformation Kit
          files (<code>llms.txt</code>, <code>schema-org.jsonld</code>, <code>robots-ai-patch.txt</code>,{" "}
          <code>AI_IDE_FIX_PROMPT.md</code>, middleware/MCP starters, verified via{" "}
          <code>MANIFEST.sha256</code>) are
          engineering templates and must be reviewed by the customer in staging before production
          deployment.
        </p>
      </section>

      <section className="space-y-3">
        <h2>6. Limitation of Liability &amp; Diagnostic Disclaimer</h2>
        <p>
          We are liable without limitation for intent (<em>Vorsatz</em>), gross negligence (
          <em>grobe Fahrlässigkeit</em>), injury to life, body, or health, fraudulent concealment,
          and under the German Product Liability Act (<em>ProdHaftG</em>). For slight negligence (
          <em>leichte Fahrlässigkeit</em>), liability applies only upon breach of essential
          contractual obligations (<em>Kardinalpflichten</em>) and is capped at foreseeable,
          contract-typical damages.
        </p>
        <p>
          Automated readiness scores, prompts, and <code>llms.txt</code> blueprints are technical
          diagnostics and do not guarantee third-party AI ranking, citations, traffic, or legal
          compliance of the scanned target website.
        </p>
      </section>

      <section className="space-y-3">
        <h2>7. Consumer Right of Withdrawal</h2>
        <p>
          Consumers have a statutory 14-day right of withdrawal, subject to premature expiry upon
          immediate digital execution with express consumer consent (§ 356(4)/(5) BGB). See our{" "}
          <Link href="/withdrawal">Right of Withdrawal</Link>.
        </p>
      </section>

      <section className="space-y-3">
        <h2>8. Governing Law, Venue &amp; Dispute Resolution (§ 36 VSBG)</h2>
        <p>
          German law applies excluding the CISG, preserving mandatory consumer protection laws of
          your EU country of residence (Art. 6 Rome I Regulation). Exclusive place of jurisdiction
          for merchants (<em>Kaufleute</em>) is Berlin, Germany. Pursuant to § 36 VSBG, we are
          neither willing nor obliged to participate in consumer arbitration proceedings.
        </p>
      </section>
    </>
  );
}

/* ========================================================================== */
/*  4. WIDERRUFSBELEHRUNG / RIGHT OF WITHDRAWAL (§§ 312g, 355, 356 Abs. 4/5)  */
/* ========================================================================== */

export function WithdrawalDe() {
  return (
    <>
      <section className="space-y-3">
        <h2>Widerrufsbelehrung für Verbraucher (§§ 312g, 355 BGB)</h2>
        <h3>Widerrufsrecht</h3>
        <p>
          Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu
          widerrufen. Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.
        </p>
        <p>
          Um Ihr Widerrufsrecht auszuüben, müssen Sie uns:
        </p>
        <div className="rounded-xl border border-white/[0.07] bg-[#101018] p-4 text-[14px] text-[#E6E9F5]">
          {LEGAL_ENTITY.ownerName} ({LEGAL_ENTITY.brandName})
          <br />
          {LEGAL_ENTITY.street}, {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city},{" "}
          {LEGAL_ENTITY.countryDe}
          <br />
          Telefon: <a href={LEGAL_ENTITY.phoneHref}>{LEGAL_ENTITY.phoneDisplay}</a>
          <br />
          E-Mail: <a href={`mailto:${LEGAL_ENTITY.emailPrimary}`}>{LEGAL_ENTITY.emailPrimary}</a>
        </div>
        <p>
          mittels einer eindeutigen Erklärung (z. B. ein mit der Post versandter Brief oder eine
          E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können
          dafür das untenstehende Muster-Widerrufsformular verwenden, das jedoch nicht
          vorgeschrieben ist. Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung
          über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Folgen des Widerrufs</h2>
        <p>
          Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen
          erhalten haben, unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag
          zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses Vertrags bei uns
          eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei
          der ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich
          etwas anderes vereinbart; in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte
          berechnet.
        </p>
        <p>
          Haben Sie verlangt, dass eine Dienstleistung während der Widerrufsfrist beginnen soll, so
          haben Sie uns einen angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt,
          zu dem Sie uns von der Ausübung des Widerrufsrechts hinsichtlich dieses Vertrags
          unterrichten, bereits erbrachten Dienstleistungen im Vergleich zum Gesamtumfang der im
          Vertrag vorgesehenen Dienstleistungen entspricht.
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-[#FF8A3D]/25 bg-[#FF8A3D]/[0.04] p-5">
        <h2>Vorzeitiges Erlöschen des Widerrufsrechts (§ 356 Abs. 4 &amp; Abs. 5 BGB)</h2>
        <p>
          Bei einem Vertrag über die Bereitstellung nicht auf einem körperlichen Datenträger
          befindlicher digitaler Inhalte (z. B. sofortige Freischaltung von
          Headless-Kit-Pass-Credits, Headless-Transformation-Kit-ZIP-Archiven, <code>llms.txt</code>- und JSON-LD-Dateien) erlischt das
          Widerrufsrecht vorzeitig gemäß <strong>§ 356 Abs. 5 BGB</strong>, wenn wir mit der
          Vertragserfüllung begonnen haben, nachdem Sie ausdrücklich zugestimmt haben, dass wir mit
          der Vertragserfüllung vor Ablauf der Widerrufsfrist beginnen, und Ihre Kenntnis davon
          bestätigt haben, dass Sie durch Ihre Zustimmung mit Beginn der Vertragserfüllung Ihr
          Widerrufsrecht verlieren.
        </p>
        <p>
          Bei einem Vertrag über die Erbringung digitaler Dienstleistungen erlischt das
          Widerrufsrecht gemäß <strong>§ 356 Abs. 4 BGB</strong>, wenn die Dienstleistung
          vollständig erbracht wurde und Sie vor Beginn ausdrücklich zugestimmt sowie Ihre Kenntnis
          vom Verlust des Widerrufsrechts bei vollständiger Vertragserfüllung bestätigt haben.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Muster-Widerrufsformular</h2>
        <p className="text-[13px] text-[#9BA3B3]">
          (Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und
          senden Sie es zurück.)
        </p>
        <div className="rounded-xl border border-white/[0.08] bg-[#0B0B12] p-5 font-mono text-[13px] leading-relaxed text-[#E6E9F5]">
          <p>
            An: {LEGAL_ENTITY.ownerName} ({LEGAL_ENTITY.brandName}), {LEGAL_ENTITY.street},{" "}
            {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city}, {LEGAL_ENTITY.countryDe}, E-Mail:{" "}
            {LEGAL_ENTITY.emailPrimary}
          </p>
          <p className="mt-4">
            Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den
            Kauf der folgenden Waren (*) / die Erbringung der folgenden Dienstleistung (*):
          </p>
          <p className="mt-3 text-[#9BA3B3]">
            — Bestellt am (*) / erhalten am (*): ___________________________
            <br />
            — Name des/der Verbraucher(s): _________________________________
            <br />
            — Anschrift / Konto-E-Mail des/der Verbraucher(s): _____________
            <br />
            — Unterschrift (nur bei Mitteilung auf Papier) / Datum: ________
          </p>
          <p className="mt-3 text-[11px] text-[#7D8597]">(*) Unzutreffendes streichen.</p>
        </div>
      </section>
    </>
  );
}

export function WithdrawalEn() {
  return (
    <>
      <section className="space-y-3">
        <h2>Consumer Right of Withdrawal (§§ 312g, 355 BGB)</h2>
        <h3>Right of Withdrawal</h3>
        <p>
          You have the right to withdraw from this contract within fourteen (14) days without giving
          any reason. The withdrawal period is fourteen days from the day of the conclusion of the
          contract.
        </p>
        <p>To exercise your right of withdrawal, inform us by a clear statement (letter or email):</p>
        <div className="rounded-xl border border-white/[0.07] bg-[#101018] p-4 text-[14px] text-[#E6E9F5]">
          {LEGAL_ENTITY.ownerName} ({LEGAL_ENTITY.brandName})
          <br />
          {LEGAL_ENTITY.street}, {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city},{" "}
          {LEGAL_ENTITY.countryEn}
          <br />
          Phone: <a href={LEGAL_ENTITY.phoneHref}>{LEGAL_ENTITY.phoneDisplay}</a>
          <br />
          Email: <a href={`mailto:${LEGAL_ENTITY.emailPrimary}`}>{LEGAL_ENTITY.emailPrimary}</a>
        </div>
      </section>

      <section className="space-y-3">
        <h2>Effects of Withdrawal</h2>
        <p>
          If you withdraw from this contract, we will reimburse all payments received from you
          without undue delay and no later than 14 days from the day we receive your withdrawal
          notice, using the same payment method used for the original transaction at no fee to you.
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-[#FF8A3D]/25 bg-[#FF8A3D]/[0.04] p-5">
        <h2>Premature Expiry for Immediate Digital Execution (§ 356(4) &amp; (5) BGB)</h2>
        <p>
          For contracts supplying digital content not on a tangible medium (such as instant Headless
          Kit Pass unlocks, Headless Transformation Kit ZIP downloads, and generated{" "}
          <code>llms.txt</code> / JSON-LD
          files), the right of withdrawal expires prematurely pursuant to{" "}
          <strong>§ 356 Abs. 5 BGB</strong> once we begin execution after you have expressly
          consented to immediate performance before expiry of the withdrawal period and acknowledged
          that you thereby lose your right of withdrawal. For digital services, premature expiry
          applies upon full performance following your express consent and acknowledgment pursuant
          to <strong>§ 356 Abs. 4 BGB</strong>.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Model Withdrawal Form (Muster-Widerrufsformular)</h2>
        <div className="rounded-xl border border-white/[0.08] bg-[#0B0B12] p-5 font-mono text-[13px] leading-relaxed text-[#E6E9F5]">
          <p>
            To: {LEGAL_ENTITY.ownerName} ({LEGAL_ENTITY.brandName}), {LEGAL_ENTITY.street},{" "}
            {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city}, {LEGAL_ENTITY.countryEn}, Email:{" "}
            {LEGAL_ENTITY.emailPrimary}
          </p>
          <p className="mt-4">
            I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract for the
            provision of the following digital service / content (*):
          </p>
          <p className="mt-3 text-[#9BA3B3]">
            — Ordered on (*) / received on (*): ____________________________
            <br />
            — Name of consumer(s): _________________________________________
            <br />
            — Address / Account email: _____________________________________
            <br />
            — Signature (only if submitted on paper) / Date: _______________
          </p>
          <p className="mt-3 text-[11px] text-[#7D8597]">(*) Delete as appropriate.</p>
        </div>
      </section>
    </>
  );
}
