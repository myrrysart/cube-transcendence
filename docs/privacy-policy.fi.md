# Tietosuojakäytäntö

<!-- DOC_META: status=review version=1 -->
<!-- DOC_SYNC: Keep this Finnish translation aligned with privacy-policy.md. -->
<!-- DOC_TODO: PRIVACY_FI_REVIEW — have a Finnish-speaking teammate verify completeness against the English policy and approve the operator details before evaluation. -->

Voimaantulopäivä: 7. joulukuuta 2026.

Cube Challenge Multiplayer on 42-opintoihin kuuluva perspektiivipiirustuspeli. Tämä käytäntö koskee paikallista tai koulun verkossa käytettävää versiota, jota projektiryhmä ylläpitää pelin isäntäkoneella. Palvelua ei ole julkaistu internetissä.

## Kerättävät tiedot ja käyttötarkoitukset

- Tilit: sähköpostiosoite, näyttönimi, tilin tunniste ja luontiaika rekisteröitymistä, kirjautumista ja pelaajien tunnistamista varten. Salasanoista tallennetaan vain suolatut scrypt-tiivisteet.
- Profiilit ja ystävät: vapaaehtoinen esittelyteksti, 256×256 WebP-kuvaksi muunnettu profiilikuva, kuvan päivitysaika ja ystävyyssuhteet pelaajien tunnistamista ja ystävälistaa varten. Alkuperäisen kuvan metatiedot poistetaan muunnoksessa.
- Istunnot: istuntotunnuksen tiiviste, tiliviite, istunnon tyyppi, viimeisin kirjautuneen käyttäjän läsnäoloviesti ja vanhenemisaika pyyntöjen todentamista varten. Selain saa alkuperäisen tunnuksen välttämättömässä evästeessä; sitä ei palauteta tilin JSON-tiedoissa.
- Moninpeli: huonejäsenyys, valmius, viimeisin läsnäolo, kierroksen osallistujat ja aikaleimat, lähetetyt piirustuspisteet, lähetysajat, pisteet, sijoitukset ja tulokset pelin suorittamista, pisteytystä ja tulosten palauttamista varten.
- Keskustelu: viestin teksti, lähettäjän tili- ja huoneviitteet sekä palvelimen aikaleimat huonekeskusteluja ja liian nopean lähettämisen rajoittamista varten.
- Ylläpito: pyynnöt välittävät yhteysosoitteen ja selaimen otsakkeet palvelimelle. Kirjautumisen nopeusrajoitus säilyttää yhteysosoitteen väliaikaisesti prosessin muistissa. Prosessi- ja virhelokeissa voi olla teknisiä tietoja; HTTP-pääsyloki ei ole tässä kokoonpanossa käytössä.

## Mitä muut pelaajat näkevät

Kirjautuneet rekisteröityneet pelaajat, jotka tietävät pelaajatunnuksen, voivat nähdä näyttönimen, esittelytekstin, profiilikuvan, liittymispäivän ja likimääräisen paikallaolotilan. Sähköposteja, salasanatiivisteitä ja istuntotietoja ei näytetä. Ystävälista näyttää hyväksytyt molemminpuoliset ystävyydet. Odottavat ystäväpyynnöt näkyvät vain vastaanottajan ilmoituksissa. Kumpikin osapuoli voi poistaa ystävyyden milloin tahansa. Paikallaolotila perustuu moninpeli- tai profiilinäkymän viimeisten 45 sekunnin aikana lähettämään läsnäoloviestiin eikä takaa, että henkilö on näppäimistön ääressä. Huoneen jäsenet näkevät näyttönimet, valmiuden ja huoneen läsnäolon. Lähettämättömät piirustusviivat ovat vain selaimen muistissa. Hyväksytyt piirustukset tallennetaan isäntäkoneelle ja pidetään yksityisinä kierroksen ajan. Kierroksen sulkeuduttua sen osallistujat näkevät lopulliset piirustukset, palautteen, pisteet ja sijoitukset. Huoneeseen pääsy vaatii istunnon ja jäsenyyden. Huonetunnus ei ole salasana.

Huonekeskustelu näkyy kaikille nykyisille jäsenille, myös viestin lähettämisen jälkeen liittyneille. Käyttöliittymä ja uudelleenyhdistäminen näyttävät 50 viimeisintä viestiä. Vanhemmat viestit säilyvät tietokannassa, mutta niitä ei voi selata tässä käyttöliittymässä. Huoneesta poistuminen tai uloskirjautuminen lopettaa pääsyn keskusteluun. Viestit ovat pelkkää tekstiä; yksityisviestejä tai liitteitä ei ole. Älä lähetä arkaluonteisia henkilötietoja keskusteluun.

Moninpeli- ja profiilinäkymät ovat käyttäjille tarkoitettu sovellus ja käyttävät taustapalvelinta. Kehityksen testirajapinnat vaativat erillisen käyttöönoton, eikä sisäisiä sisällöntuotantotyökaluja näytetä käyttäjävalikossa. Kehitysvieraat on poistettu käytöstä oletusarvoisessa HTTPS-kokoonpanossa. Mainosseurantaa tai kolmannen osapuolen analytiikkaa ei ole toteutettu.

## Evästeet ja tietoturva

Välttämätön cube_session-eväste todentaa käyttäjän. Se vanhenee 24 tunnissa, käyttää HttpOnly- ja SameSite=Strict-asetuksia, on rajattu /api-polkuun ja merkitty Secure-asetuksella oletusarvoisessa HTTPS-kokoonpanossa. Uloskirjautuminen mitätöi nykyisen istunnon ja poistaa evästeen. Valinnaisia analytiikka- tai mainosevästeitä ei ole.

Selainyhteydet käyttävät HTTPS- ja WSS-protokollia paikallisesti myönnetyllä varmenteella. Pelaajien on luotettava isäntäkoneen paikalliseen varmentajaan. Dockerin sisäiset API- ja tietokantayhteydet kulkevat isäntäkoneen yksityisessä konttiverkossa. Salasanojen ja istuntotunnusten tiivistys sekä pääsyn tarkistukset pienentävät riskejä, mutta mikään järjestelmä ei takaa täydellistä turvallisuutta. Älä käytä arkaluonteisia piirustuksia tai samaa salasanaa kuin toisessa palvelussa.

## Tallennus, säilytys ja luovuttaminen

Tietokanta tallennetaan paikallisen istunnon isäntäkoneen Docker-taltiolle. Se säilyy tavallisten uudelleenkäynnistysten ja sammutusten yli. Tilit, profiilit, profiilikuvat, ystävyyssuhteet, lähetetyt piirustukset, keskustelut, huoneet ja tulokset säilyvät, kunnes ylläpitäjä poistaa tiedot käsin. Automaattista tili- tai pelitietojen poistamista ei ole toteutettu. Vanhentuneilla istunnoilla ei voi kirjautua, mutta niiden tietokantarivejä ei poisteta automaattisesti. Compose-kokoonpanossa ei ole automaattista etävarmuuskopiointia eikä ulkoista analytiikkapalvelua. Ylläpitäjän on hyväksyttävä konkreettinen esittelytietojen poistoaikataulu ennen arviointia tai laajempaa käyttöä.

Ylläpitäjät, joilla on pääsy isäntäkoneeseen tai tietokantaan, voivat nähdä tallennetut tiedot. Muut pelaajat saavat vain edellä kuvatut sallitut näkymät. Sovellus ei myy tietoja eikä lähetä pelitietoja mainospalveluille.

## Tietopyynnöt, korjaaminen, poistaminen ja kysymykset

Ota yhteyttä osoitteeseen student@hive.fi tai suoraan peliä isännöivään ryhmän jäseneen kysyäksesi tiedoistasi tai pyytääksesi korjausta tai poistoa. Älä lähetä salasanoja tai istuntotunnuksia. Ylläpitäjän on varmistettava, että pyyntö koskee omaa tiliäsi. Voit muokata profiiliasi, poistaa profiilikuvasi ja ystävyyksiä sovelluksessa. Tilin poistamiseen tai tietojen vientiin ei ole itsepalvelurajapintaa, eikä uloskirjautuminen poista pelitietoja. Moninpelin yhteisiin tietoihin liittyvät poistopyynnöt vaativat ylläpitäjän tarkastuksen. Tämä käytäntö ei lupaa automatisoitua GDPR-toimintoa, jota sovellus ei toteuta. Ryhmän on tarkistettava yhteyspostilaatikko, pyyntöjen käsittelytapa ja sovellettavat tietosuojavelvoitteet ennen arviointia tai paikallista opetusesittelyä laajempaa käyttöä.

Muutokset julkaistaan tällä sivulla päivitetyllä päivämäärällä. Tarkista käytäntö uudelleen, jos isäntäkone, kerättävät tiedot tai sovelluksen ominaisuudet muuttuvat.
