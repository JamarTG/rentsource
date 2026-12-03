# JARentSource design guide

JARentSource follows a clean, eBay-style marketplace look. **Use the shared components below
instead of styling one-off elements.** If something new is needed, add or extend a shared
component in `src/components/ui/` rather than hand-rolling classes on a page.

## Foundations

| Token | Value | Use |
|---|---|---|
| Font | DM Sans | Everything |
| `brand-600` | #0F766E (deep teal) | Primary actions only (main button, search button) |
| `accent-400` | #F97362 (coral) | Sparingly: "attention" dots and icons |
| `ink` | #0F172A | Text, selected states (active filter pills, selected options) |
| `subtle` | #475569 | Secondary text |
| `surface` | #F1F5F4 | Soft panels, hover backgrounds, empty states |
| `line` | #E2E8F0 | Borders and dividers |
| `danger` | #B42318 | Errors only |

Tokens live in `src/styles/index.css`. Never use raw hex values in components.

### Motion and pointers

Small, quick motion makes clicking around feel good. Use the shared animations in `index.css`,
always with `motion-safe:` so people who turn on "reduce motion" get none:

| Moment | Class |
|---|---|
| Menus and dropdowns opening | `animate-menu-in` (with `origin-top-left/right`) |
| Dialogs | backdrop `animate-fade-in`, panel `animate-dialog-in` |
| Side drawers | `animate-drawer-in`; toasts `animate-toast-in`; phone menu `animate-slide-down` |
| A new page | `animate-page-in` (keyed by route, so switching chats/listings doesn't remount) |
| Something just changed (count bubble, copied tick, saved bookmark) | `animate-pop`, keyed by the value |
| Photos changing | `animate-fade-in`, keyed by the photo |
| New chat message | `animate-message-in` |
| Saving a listing | the heart pop, ring and sparks in `FavouriteButton` |

Hover colours fade automatically on links, buttons and fields (base styles). Everything
clickable shows the hand cursor and disabled controls show "not allowed" (also base styles), so
don't add `cursor-*` classes by hand.

### Light and dark mode

Every token has a dark value (`html.dark` in `index.css`), so anything built from tokens works in
both themes with no `dark:` classes. One icon at the top right switches themes (`ThemeToggle`: a moon
in light mode, a sun in dark mode). It follows the device until first used, then remembers the choice;
`index.html` applies it before the first paint.

- `white` is the page and card background, not literally white: it turns near-black in dark mode.
  So `bg-ink text-white` (selected pills) inverts correctly in both themes.
- Text on teal or red fills uses `text-on-fill` (always white), never `text-white`.
- Text on coral count bubbles uses `text-on-accent` (always dark).
- Teal text, links and outlines use `brand-strong`; keep `brand-500`–`700` for fills only.
- Backdrops behind dialogs and drawers use `bg-black/40`, never an `ink` colour.
- Check new screens in both themes before shipping.

## Shape

- **Pills (`rounded-full`)**: anything you click or that labels something: buttons, filter
  pills, tags, back links, the search bar, icon buttons.
- **Rounded cards (`rounded-xl`, large panels `rounded-2xl`)**: containers: cards, alerts,
  photo tiles, form panels.
- **One border weight**: outlined controls (pills, the search bar, inputs, secondary buttons)
  use `border-ink/25`, darkening to `border-ink/40` on hover and `border-ink/60` on focus.
  Pill text is `text-ink/75` until hovered or selected. Never `border-ink/50`+ at rest.
- **Verify-email prompt**: `VerifyEmailNote` only: one plain line ("Verify your email to …")
  with a small "Resend link" button. Say "verify", never "confirm". No banner, no card.
- **Square (no rounding)**: dropdown menus and their items, and the gold "Featured" photo
  label. Otherwise avoid `rounded-md`/`rounded-sm`.
- **Buttons are glossy**: `Button`/`ButtonLink`/`buttonClasses` use a soft top-to-bottom
  gradient with a thin light top edge (no heavy shadow); on press they dip 1px, shrink
  slightly and darken. Use `size="xs"` for compact
  actions (Resend, Chat) and `size="icon"` for icon-only buttons (Copy). Never override a
  size's padding with `px-0`. Pills and chips that aren't `Button`s add `pressable` so they
  still react to a press.
  Teal controls that aren't `Button`s (the header Search button) use `primaryFill`; round white
  controls on photos (arrows, the save heart) use `raisedSurface`. Every button looks raised in
  both themes; never a flat fill.

## Components

| Need | Use | Don't |
|---|---|---|
| A button or button-looking link | `Button` / `ButtonLink` (`primary`, `secondary`, `ghost`, `danger`) | Custom `<button className="bg-…">` |
| "Back to …" at the top of a page | `BackLink` | `← Text` links |
| A status, category or method label | `Tag` (`neutral`, `positive`, `attention`, `critical`; `inverse` on photos) | Coloured `<span>` badges, filled colour blocks |
| Something worth flagging on a listing photo (featured, ask for dates, unavailable) | `PhotoLabels`: small pills with a soft shadow, top-left of the photo (Airbnb style): gold for "Featured", white with dark text for availability. Unavailable listings also get a faded photo (`CardPhotos dimmed`). Never label the normal "available" state. | Coloured badges, frames or rings on cards |
| Delivery and "new" on cards | Plain text, as on eBay: "NEW" in small bold teal caps above the title; "Free delivery" (bold) or "+J$1,500 delivery" under the price | Pills or icons for these |
| A listing's status on the owner's own pages (My listings, edit page) | `ListingStatusLine`: one plain line, bold status word then detail, e.g. "**Live** · until 9 Jan · Featured until 7 Dec" | Status or promotion tags (admins keep `StatusBadge`) |
| Contact methods shown to signed-out visitors | One plain line: "Reachable by WhatsApp, phone or email." | Tags, pills or icons per method |
| A message or notice in a page | `Alert` (`info`, `success`, `warning`, `error`; optional `title`) | Hand-coloured boxes |
| A validation message under a field | `FieldError` (built into `TextField`, `SelectField`, `TextAreaField`) | `<p className="text-danger">` |
| Text inputs, selects, textareas, checkboxes | `TextField`, `SelectField`, `TextAreaField`, `Checkbox` | Raw `<input>` with custom classes |
| Phone numbers | `PhoneField` (🇯🇲 +1 prefix, digits only, formats as 876-555-1234) | `TextField type="tel"` |
| Money / whole numbers | `AmountField` / `WholeNumberField` (letters can't be typed) | Free-text inputs for numbers |
| Picking one option from a list with details (packages, plans) | `OptionCard` (white box, ink border when selected, price on the right) | Custom radio rows |
| Icons | `src/components/ui/icons.tsx` | New inline SVGs scattered in pages |
| Page width | `Container` (`wide` for browse/header/footer, `default`, `narrow` for forms) | Custom `max-w-*` wrappers |

## Patterns

- **Text casing**: lowercase for navigation and small labels: header and mobile nav, header
  dropdown menus, the category sidebar, filter pills (`PillToggle`, `FilterPill` labels) and `Tag`s. Sentence case
  everywhere else: headings, buttons, form labels, alerts, emails and body text. Never
  lowercase names, places, prices or anything users typed (parishes, listing titles, a
  selected filter value), so apply `lowercase` to the fixed label only.
- **Tags** are small outlined pills: white background, short lowercase semibold text, and
  the border and text in the same tone colour. Keep the text to one to three words.
- **Colour carries meaning through outlines and icons**, not by filling large areas. Alerts
  are a coloured icon and a line of text, with no box around them.
- **"NEW"** (plain text) sits above the title on cards for items published
  in the last 3 days, in the text area, never on the photo.
- **Selected state = ink** (dark fill or bold text), as with the filter pills and sort.
- **Links** are dark text that underline on hover; no blue/teal paragraph links except
  sign-in prompts.
- **Listing cards** are borderless: rounded photo, then title, price, location.
- **Sign-in pages** use `AuthLayout` (logo only, no navbar).
- **Browse page** fills the screen on desktop (`handle: { fullHeight: true }` on the route): the
  page doesn't scroll, only the results pane does, with the `scrollbar-brand` (teal) scrollbar.
  Use `scrollbar-brand` for any other inner scroll area.
- **Category sidebar** shows counts in brackets, e.g. "Generators (4)", following the current
  search and filters.
- **Card photos** use `CardPhotos`: ‹ › buttons and dots only when there's more than one photo.
- **Notifications**: one place, the chat icon in the top bar (count bubble in `accent-400`) and a
  short pop-up when a message arrives while the user is on the site. Rental requests arrive as chat
  messages, so they need no separate bell. Every request and message also goes by email.
- **Sponsored**: any promoted listing shows a neutral `Tag` "Sponsored" above its title, and the
  Featured row is labelled "Sponsored listings". Paid placement is always disclosed.
- **Top bar: what goes where.**
  - **Text links**: main destinations and the main action, the same for everyone: browse
    listings · wanted · list an item.
  - **"My account ▾"** (opens on hover, tap on phones): personal pages used now and then:
    my listings · requests · account settings · sign out.
  - **Icons at the far right**, round with a soft hover: things people glance at, often with a
    count: saved ♡ · messages (count on the icon's corner) · theme.
  - Never put the same destination in two of these places. Phones show everything in the menu
    list instead.
- **Page layout**: account, request, admin and form pages are centred (`Container` default or
  `narrow`); only browse pages, the header and footer use `wide`.
- **Page header**: start every page with `PageHeader` (title, short description, optional action,
  divider line), like the browse page's top row.
- **Panels**: page sections and cards use the soft borderless panel (`Card`, i.e.
  `rounded-2xl bg-surface`), like the Featured box. Popovers and menus stay white with a shadow.
  Inside a panel, nested boxes are white so they stay visible.
- **Choosing one option from a row** uses `PillToggle` (same look as the filter buttons).
- **Keep it simple**: don't add filters, tabs or extra controls a page doesn't clearly need.

- **Wanted** is a dense list, not cards: one row per post (title, then "category · parish · when"
  in plain text, poster and replies small underneath, budget right-aligned). Posts needed within a
  week say so in bold ("needed tomorrow"). Search, category (with counts), parish, "needed this
  week" and sort sit in one row and live in the URL. Owners hear about new posts in one daily
  digest email, never one email per post.

- **Filters by screen size**: large screens show the individual filter pills; smaller screens show one
  "Filters (n)" button that opens a drawer with every filter and the categories. Never both.

- **Payments**: prices always come from admin-managed packages (`/admin/packages`), never from
  code. Pages only show "Payment received" once the backend confirms it; the test payment page
  is always labelled with a "Test mode" tag and a "No real money is charged" alert.
- **Messaging keeps people on the site**: renters and owners talk in Messages (`/messages`), one
  chat per renter per listing. Rental requests post into that chat. Chat bubbles: mine = teal on
  the right, theirs = `surface` on the left. "Message" is the main action wherever two people need
  to talk (listing page, request rows); email/phone are secondary. Request rows stay simple (no
  status tags).
- **Admin area (staff view)**: admins are staff, not customers, so they get their own top bar:
  the admin areas sit straight on the left (Overview, Review listings, Reports, Users, Packages
  and prices), bold when current, with `accent-400` count bubbles for listings waiting for
  review and open reports. The right keeps Browse listings and Wanted, plus a short "Admin ▾"
  menu (Account settings, Sign out). Admins never see customer tools: no List an item, My
  listings, Saved, Requests, Messages, favourite hearts, saved searches, footer "List it",
  or listing contact settings. Signing in lands them on `/admin`.
- **Staff on customer pages**: where a renter would act, admins get a moderation panel in the
  same place and style instead: on a listing, status, owner (linked to their admin page) and
  Approve / Reject / Suspend / Reinstate plus promotions; on a wanted post, Remove post. Listing
  decisions on the review page use the round ✓ (approve) / ✗ (reject) buttons. Anything that bans
  a person, removes a post or rejects/suspends a listing goes through `ConfirmDialog` first.
- **Verified businesses**: a paid badge staff grant by hand (call to confirm, take the fee
  offline, approve with a payment note). The price is the "Business verification" package on
  `/admin/packages`. On a listing the owner card shows the business name, a teal
  "✓ Verified business" line (`CheckCircleIcon`, `text-brand-strong`), then the person's name.
  Plain text, no pill. Businesses apply from Account settings; staff review at
  `/admin/verifications`.
- **Saved searches** live in the header search bar: the bookmark saves the current search, and
  focusing the bar lists saved searches (bell = email alerts, × = delete). No separate page.
- **Parish**: the top-bar location picker remembers the user's parish and browse opens there.
- **Handover**: "Pick up / meet up" and "Delivery" (optional fee; 0 = free). Cards show a
  "Delivery" / "Free delivery" tag.
- **Copy**: keep text minimal. If a word isn't needed, leave it out.
