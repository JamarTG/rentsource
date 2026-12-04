import { Link } from 'react-router';
import { BRAND, LEGAL } from '@rentsource/shared';
import { LegalList, LegalPage, LegalSection } from '@/features/legal/LegalPage';

/**
 * Terms of service. Plain-language draft for a Jamaican marketplace: have a Jamaican lawyer
 * review it before launch, especially liability, refunds and prohibited items.
 */
export function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      intro={`These terms are the agreement between you and ${BRAND.name} when you use the site. By creating an account, you agree to them.`}
    >
      <LegalSection title={`What ${BRAND.name} is`}>
        <p>
          {BRAND.name} is a place for owners to list items for rent and for renters to find them. We
          aren't a party to any rental. The owner and renter agree the dates, price, deposit,
          handover and condition between themselves, and each is responsible for keeping to what
          they agreed.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <LegalList>
          <li>You must be 18 or older and able to enter into a contract.</li>
          <li>Give your real name and an email address you use. Keep your details up to date.</li>
          <li>Keep your password private. You're responsible for what happens on your account.</li>
          <li>One account per person, unless we agree otherwise.</li>
        </LegalList>
      </LegalSection>

      <LegalSection title="Listing an item">
        <LegalList>
          <li>Only list items you own or have the right to rent out.</li>
          <li>
            Describe the item honestly, with real photos, its condition and any rules for using it.
          </li>
          <li>Keep availability up to date and reply to renters in good time.</li>
          <li>
            Listings are reviewed before they go live. We can reject or take down a listing that
            breaks these terms, and we'll tell you why.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="Items you can't list">
        <LegalList>
          <li>Firearms, ammunition, weapons and explosives.</li>
          <li>Illegal drugs, or anything illegal to own or rent in Jamaica.</li>
          <li>Stolen goods, or items you don't have the right to rent out.</li>
          <li>
            Anything that needs a licence or permit to rent out (for example, motor vehicles for
            hire) unless you hold it.
          </li>
          <li>Unsafe items, including recalled products and faulty electrical equipment.</li>
          <li>Living animals, and services rather than items.</li>
        </LegalList>
      </LegalSection>

      <LegalSection title="Renting an item">
        <LegalList>
          <li>
            Check the item when you collect it, and raise any problem with the owner straight away.
          </li>
          <li>
            Use it with care, follow the owner's rules, and return it on time and in the same
            condition.
          </li>
          <li>
            If you damage, lose or return the item late, you're responsible to the owner as agreed
            between you.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="Deposits, damage and disputes">
        <p>
          Owners may ask for a deposit. Agree in writing (in your {BRAND.name} messages is fine)
          what it covers and when it's returned. Disputes about a rental are between the owner and
          renter. We may help by sharing information from the site, but we don't decide disputes or
          guarantee any item, owner or renter.
        </p>
      </LegalSection>

      <LegalSection title="Fees and payments">
        <LegalList>
          <li>
            Browsing, listing items, messaging and requesting items are free. Listings stay up for a
            set time and you can renew them free.
          </li>
          <li>
            We may offer optional paid extras, such as promoting a listing or a verified business
            badge. Each shows its price before you pay, and you never have to buy one to list or
            rent.
          </li>
          <li>
            Payments for paid extras are taken by our payment provider. An extra starts when it's
            paid for and isn't refundable once it has started, except where the law requires. If
            something goes wrong with one, email{' '}
            <a href={`mailto:${LEGAL.supportEmail}`} className="underline">
              {LEGAL.supportEmail}
            </a>
            .
          </li>
          <li>
            Money for a rental (the price and any deposit) is paid between owner and renter. It
            never goes through {BRAND.name}.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="Behaving well">
        <p>Don't use {BRAND.name} to:</p>
        <LegalList>
          <li>mislead, harass or threaten anyone;</li>
          <li>send spam, or take conversations elsewhere to avoid fees or our rules;</li>
          <li>post someone else's personal details or content without permission;</li>
          <li>scrape the site, break its security, or interfere with how it works.</li>
        </LegalList>
        <p>
          Use the report button on a listing or in a chat if something looks wrong. We may remove
          content, limit features or close accounts that break these terms.
        </p>
      </LegalSection>

      <LegalSection title="Your content">
        <p>
          You own what you post. You give us permission to show it on {BRAND.name} and to use it to
          promote your listing and the site, for as long as it's on the site.
        </p>
      </LegalSection>

      <LegalSection title="Our responsibility">
        <p>
          We work to keep {BRAND.name} running and safe, but the site is provided as it is. As far
          as the law allows, we aren't responsible for items, rentals or what members do, and our
          total liability to you is limited to the fees you paid us in the 12 months before the
          claim. Nothing in these terms takes away rights you have under Jamaican consumer law.
        </p>
      </LegalSection>

      <LegalSection title="Ending your account">
        <p>
          You can delete your account at any time from{' '}
          <Link to="/account" className="underline">
            your account
          </Link>
          . We can suspend or close an account that breaks these terms. See our{' '}
          <Link to="/privacy" className="underline">
            privacy policy
          </Link>{' '}
          for what happens to your data.
        </p>
      </LegalSection>

      <LegalSection title="Changes and law">
        <p>
          If we change these terms in a way that matters, we'll update the date above and tell you
          before it takes effect. These terms are governed by the laws of Jamaica, and the courts of
          Jamaica deal with any dispute about them.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
