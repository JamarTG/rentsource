# RentSource design guide

RentSource follows a clean, eBay-style marketplace look. **Use the shared components below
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

## Shape

- **Pills (`rounded-full`)**: anything you click or that labels something: buttons, filter
  pills, tags, back links, the search bar, icon buttons.
- **Rounded cards (`rounded-xl`, large panels `rounded-2xl`)**: containers: cards, alerts,
  photo tiles, form panels.
- **One border weight**: outlined controls (pills, the search bar, inputs, secondary buttons)
  use `border-ink/25`, darkening to `border-ink/40` on hover and `border-ink/60` on focus.
  Pill text is `text-ink/75` until hovered or selected. Never `border-ink/50`+ at rest.
- **Verify-email prompt**: `VerifyEmailNote` only, a gold-glass card ("One step left",
  "Verify your email to …", the address, a primary "Resend link" button). Say "verify",
  never "confirm". No site-wide banner.
- **Square (no rounding)**: dropdown menus and their items, and the gold "Featured" photo
  label. Otherwise avoid `rounded-md`/`rounded-sm`.
- **Buttons are glossy**: `Button`/`ButtonLink`/`buttonClasses` use a soft top-to-bottom
  gradient with a thin light top edge (no heavy shadow); on press they dip 1px, shrink
  slightly and darken. Use `size="xs"` for compact
  actions (Resend, Chat) and `size="icon"` for icon-only buttons (Copy). Never override a
  size's padding with `px-0`. Pills and chips that aren't `Button`s add `pressable` so they
  still react to a press.

## Components

| Need | Use | Don't |
|---|---|---|
| A button or button-looking link | `Button` / `ButtonLink` (`primary`, `secondary`, `ghost`, `danger`) | Custom `<button className="bg-…">` |
| "Back to …" at the top of a page | `BackLink` | `← Text` links |
| A status, category or method label | `Tag` (`neutral`, `positive`, `attention`, `critical`; `inverse` on photos) | Coloured `<span>` badges, filled colour blocks |
| Something worth flagging on a listing photo (featured, ask for dates, unavailable) | `PhotoLabels`: small pills with a soft shadow, top-left of the photo (Airbnb style): gold for "Featured", white with dark text for availability. Unavailable listings also get a faded photo (`CardPhotos dimmed`). Never label the normal "available" state. | Coloured badges, frames or rings on cards |
| Delivery and "new" on cards | Plain text, as on eBay: "NEW" in small bold teal caps above the title; "Free delivery" (bold) or "+J$1,500 delivery" under the price | Pills or icons for these |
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
- **Notifications**: the bell in the top bar (count bubble in `accent-400`) and a short pop-up
  when something new arrives while the user is on the site. Every notification also goes by email.
- **Sponsored**: any promoted listing shows a neutral `Tag` "Sponsored" above its title, and the
  Featured row is labelled "Sponsored listings". Paid placement is always disclosed.
- **Top-bar menus** (Lichess-style): "Requests ▾" and "My RentSource ▾" open on hover (tap on
  phones) using `DropdownMenu openOnHover`. Requests are reached only from "Requests ▾" and the
  bell. No sidebars or tab bars for account pages, and don't scatter the same links elsewhere.
- **Page layout**: account, request, admin and form pages are centred (`Container` default or
  `narrow`); only browse pages, the header and footer use `wide`.
- **Page header**: start every page with `PageHeader` (title, short description, optional action,
  divider line), like the browse page's top row.
- **Panels**: page sections and cards use the soft borderless panel (`Card`, i.e.
  `rounded-2xl bg-surface`), like the Featured box. Popovers and menus stay white with a shadow.
  Inside a panel, nested boxes are white so they stay visible.
- **Choosing one option from a row** uses `PillToggle` (same look as the filter buttons).
- **Keep it simple**: don't add filters, tabs or extra controls a page doesn't clearly need.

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
- **Admin area**: reached from the "Admin ▾" top-bar menu (admins only): Overview, Review listings,
  Users, Packages and prices. Listing decisions use the round ✓ (approve) / ✗ (reject) buttons.
  Anything that bans or unbans a person goes through `ConfirmDialog` first.
- **Saved searches** live in the header search bar: the bookmark saves the current search, and
  focusing the bar lists saved searches (bell = email alerts, × = delete). No separate page.
- **Parish**: the top-bar location picker remembers the user's parish and browse opens there.
- **Handover**: "Pick up / meet up" and "Delivery" (optional fee; 0 = free). Cards show a
  "Delivery" / "Free delivery" tag.
- **Copy**: keep text minimal. If a word isn't needed, leave it out.
