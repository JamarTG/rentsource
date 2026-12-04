import { Link } from 'react-router';
import { BRAND, LEGAL } from '@rentsource/shared';
import { LegalList, LegalPage, LegalSection } from '@/features/legal/LegalPage';

/**
 * Privacy policy, written for Jamaica's Data Protection Act, 2020. Plain-language draft:
 * have a Jamaican lawyer review it before launch. Keep it in step with what the app does.
 */
export function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={`This explains what ${BRAND.name} collects about you, why, who sees it, and how to get a copy or delete it.`}
    >
      <LegalSection title="Who we are">
        <p>
          {BRAND.name} is an online marketplace in Jamaica where people list items for rent and find
          items to rent. We are the data controller for the personal data described here, under
          Jamaica's Data Protection Act, 2020.
        </p>
      </LegalSection>

      <LegalSection title="What we collect">
        <LegalList>
          <li>
            <strong>Your account:</strong> name, email address, password (stored only as a secure
            hash we can't read), and phone number if you add one.
          </li>
          <li>
            <strong>Your listings:</strong> titles, descriptions, prices, parish, delivery details,
            and photos. We remove location data (GPS) from photos when you upload them.
          </li>
          <li>
            <strong>Contact settings:</strong> the phone or WhatsApp number you choose to show
            renters.
          </li>
          <li>
            <strong>Messages, photos and rental requests</strong> you send or receive on the site,
            including the dates and details you include. Photos sent in a chat are only shown to the
            people in it (and to our staff if the chat is reported), with location data removed.
          </li>
          <li>
            <strong>Things you save:</strong> saved listings, saved searches and their email alerts,
            and wanted posts.
          </li>
          <li>
            <strong>Reports</strong> you make about listings and conversations.
          </li>
          <li>
            <strong>Payments:</strong> what you bought, the amount and when. Card details go
            straight to our payment provider; we never see or store your card number.
          </li>
          <li>
            <strong>Technical data:</strong> a sign-in cookie, and the IP address and browser of
            each device you sign in on. Your browser also remembers the parish you picked.
          </li>
        </LegalList>
        <p>We don't use advertising trackers, and we don't sell your data.</p>
      </LegalSection>

      <LegalSection title="Why we use it">
        <LegalList>
          <li>
            <strong>To run the marketplace</strong> (our agreement with you): your account,
            listings, messages, requests and payments.
          </li>
          <li>
            <strong>To keep the site safe</strong> (our legitimate interest): reviewing listings,
            handling reports, stopping fraud and spam, and keeping sign-ins secure.
          </li>
          <li>
            <strong>To email you</strong> about your account, messages, requests and listings.
            Saved-search alerts are only sent if you turn them on, and you can turn them off at any
            time.
          </li>
          <li>
            <strong>To meet the law</strong> (legal obligation): keeping payment records and
            responding to lawful requests.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="Who sees it">
        <LegalList>
          <li>
            <strong>Everyone:</strong> your listings and wanted posts, with your first name and last
            initial and the date you joined.
          </li>
          <li>
            <strong>Signed-in members:</strong> the contact methods you switch on for your listings.
          </li>
          <li>
            <strong>The person you're dealing with:</strong> your messages and rental requests,
            including the details you put in them.
          </li>
          <li>
            <strong>Our staff:</strong> to review listings, handle reports and support you. If
            someone reports a conversation, our staff read the messages in it.
          </li>
          <li>
            <strong>Service providers</strong> who work for us: website hosting, email delivery and
            payment processing. They may store data outside Jamaica; we only use providers that
            protect it to a standard at least as high as Jamaican law requires.
          </li>
          <li>
            <strong>Authorities</strong>, only when the law requires it.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <LegalList>
          <li>Your account and content: until you delete your account.</li>
          <li>Sign-ins: each lasts up to 30 days, then expires.</li>
          <li>
            Payment records: {LEGAL.paymentRecordYears} years, for tax and accounting, even after
            you delete your account. They're kept under the name "Deleted user".
          </li>
          <li>
            Reported conversations: a copy of the messages is kept with the report as a safety
            record, even if the chat or an account is deleted later.
          </li>
          <li>Backups: copies roll off within a few weeks.</li>
        </LegalList>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>Under the Data Protection Act, 2020 you can:</p>
        <LegalList>
          <li>
            <strong>Get a copy of your data.</strong> Email{' '}
            <a href={`mailto:${LEGAL.contactEmail}`} className="underline">
              {LEGAL.contactEmail}
            </a>{' '}
            from the address on your account and we'll send it within 30 days.
          </li>
          <li>
            <strong>Correct it.</strong> Edit your profile, listings and contact settings yourself.
          </li>
          <li>
            <strong>Delete it.</strong> Delete your account from{' '}
            <Link to="/account" className="underline">
              your account
            </Link>
            . We erase your personal details straight away, except payment records we must keep.
          </li>
          <li>
            <strong>Object or withdraw consent,</strong> for example by turning off email alerts.
          </li>
          <li>
            <strong>Complain</strong> to the Information Commissioner of Jamaica if you think we've
            mishandled your data. We'd like the chance to fix it first, so please email us.
          </li>
        </LegalList>
        <p>
          For anything you can't do yourself, email{' '}
          <a href={`mailto:${LEGAL.contactEmail}`} className="underline">
            {LEGAL.contactEmail}
          </a>
          . We reply within 30 days.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          Connections are encrypted, passwords are hashed, and staff access is limited to what they
          need. If a breach puts your data at risk, we'll tell you and the Information Commissioner
          as the law requires.
        </p>
      </LegalSection>

      <LegalSection title="Age">
        <p>You must be 18 or older to create an account.</p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          If we change this policy in a way that matters, we'll update the date above and tell you
          by email or on the site before it takes effect.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
