// Sample data for the public demo. Everything here is fictional: "Contoso Outdoor" is a made-up
// outdoor-gear web shop, "Storefront" its made-up Azure DevOps project, and the people are invented.
// Hosts use example.com. Ids start at #1001 so they are obviously sample ids.

import type { Analysis } from '../components/AnalysisPanel'

export const ORG = 'contoso-outdoor-demo'
export const PROJECT = 'Storefront'
export const REPO = 'storefront-web'
export const DEMO_USER = 'dana.reyes@example.com'

export const PEOPLE = ['Dana Reyes', 'Priya Natarajan', 'Marcus Bell', 'Lena Okafor', 'Tomás Ruiz']

// ── Time helpers: the demo is always "recent", whatever day it is opened. ──
const HOUR = 3_600_000
export const ago = (days: number, hours = 0): string => new Date(Date.now() - days * 24 * HOUR - hours * HOUR).toISOString()

// ── Work items ────────────────────────────────────────────────────────────────
export interface DemoWorkItem {
  id: number; title: string; workItemType: string; state: string; assignedTo: string
  area: string; parentId?: number
}

export const WORK_ITEMS: DemoWorkItem[] = [
  { id: 1001, title: 'Checkout v2', workItemType: 'Epic', state: 'Active', assignedTo: 'Priya Natarajan', area: 'Storefront\\Checkout' },
  { id: 1002, title: 'Returns made easy', workItemType: 'Epic', state: 'Active', assignedTo: 'Marcus Bell', area: 'Storefront\\Returns' },
  { id: 1012, title: 'Apply promo codes at checkout', workItemType: 'User Story', state: 'Resolved', assignedTo: 'Lena Okafor', area: 'Storefront\\Checkout', parentId: 1001 },
  { id: 1013, title: 'Save shipping addresses to the address book', workItemType: 'User Story', state: 'Active', assignedTo: 'Tomás Ruiz', area: 'Storefront\\Accounts', parentId: 1001 },
  { id: 1014, title: 'Guest checkout with emailed receipt', workItemType: 'User Story', state: 'Active', assignedTo: 'Lena Okafor', area: 'Storefront\\Checkout', parentId: 1001 },
  { id: 1015, title: 'Split payment between gift card and credit card', workItemType: 'User Story', state: 'New', assignedTo: 'Marcus Bell', area: 'Storefront\\Checkout', parentId: 1001 },
  { id: 1016, title: 'Estimated delivery date on the cart page', workItemType: 'User Story', state: 'Resolved', assignedTo: 'Tomás Ruiz', area: 'Storefront\\Checkout', parentId: 1001 },
  { id: 1021, title: 'Product filters remember the last selection', workItemType: 'User Story', state: 'Closed', assignedTo: 'Priya Natarajan', area: 'Storefront\\Catalog' },
  { id: 1022, title: 'Back-in-stock email alerts', workItemType: 'User Story', state: 'Active', assignedTo: 'Lena Okafor', area: 'Storefront\\Catalog' },
  { id: 1023, title: 'Compare up to four tents side by side', workItemType: 'User Story', state: 'New', assignedTo: 'Tomás Ruiz', area: 'Storefront\\Catalog' },
  { id: 1031, title: 'Print a prepaid returns label', workItemType: 'User Story', state: 'Active', assignedTo: 'Marcus Bell', area: 'Storefront\\Returns', parentId: 1002 },
  { id: 1032, title: 'Order history pagination', workItemType: 'User Story', state: 'Resolved', assignedTo: 'Priya Natarajan', area: 'Storefront\\Accounts', parentId: 1002 },
  { id: 1033, title: 'Refund status timeline on the order page', workItemType: 'User Story', state: 'New', assignedTo: 'Marcus Bell', area: 'Storefront\\Returns', parentId: 1002 },
  { id: 1041, title: 'Share a wishlist with a link', workItemType: 'User Story', state: 'Active', assignedTo: 'Dana Reyes', area: 'Storefront\\Accounts' },
  { id: 1051, title: 'Promo code field accepts expired codes', workItemType: 'Bug', state: 'Active', assignedTo: 'Lena Okafor', area: 'Storefront\\Checkout' },
  { id: 1052, title: 'Order history skips page 3 after a refund', workItemType: 'Bug', state: 'New', assignedTo: 'Priya Natarajan', area: 'Storefront\\Accounts' },
]

export const workItem = (id: number): DemoWorkItem | undefined => WORK_ITEMS.find(w => w.id === id)

// ── Story content: what the Analyst / Tester / Bug Writer "produced" for each ticket. ──
export interface Case { title: string; preconditions: string; steps: { action: string; expected: string }[] }
export interface Bug {
  title: string; severity: 'Critical' | 'High' | 'Medium' | 'Low'; preconditions: string
  repro: string[]; expected: string; actual: string; fix: string
}
export interface StoryContent {
  analysis: Analysis
  kbFiles: string[]
  codeBehavior: string[]
  cases: Case[]
  bugs: Bug[]
}

const RICH: Record<number, StoryContent> = {
  1012: {
    kbFiles: ['checkout/promotions.md', 'checkout/cart-totals.md', 'glossary.md'],
    codeBehavior: [
      'PromoService.apply() rejects codes whose expiresAt is in the past (server time, UTC).',
      'Only one promo code can be active per cart; applying a second replaces the first.',
      'Percentage discounts are applied to the merchandise subtotal before tax and shipping.',
      'Codes are matched case-insensitively after trimming whitespace.',
    ],
    analysis: {
      module: 'Checkout',
      feature: 'Promo codes',
      summary: 'Shoppers can enter one promo code on the cart or payment step. A valid code discounts the merchandise subtotal and the order summary shows the saving on its own line.',
      happyPath: 'Add a tent to the cart, open the cart, enter SUMMIT10, click Apply: the summary shows "Promo SUMMIT10 −$24.90" and the total drops by 10% of the subtotal.',
      acceptanceCriteria: [
        'A valid code reduces the merchandise subtotal and shows a separate discount line [ticket]',
        'An invalid or expired code shows "This code is not valid" and leaves the total unchanged [ticket]',
        'The applied code can be removed with one click [ticket]',
        'The discount is carried through to the order confirmation email [src: checkout/promotions.md]',
      ],
      businessRules: [
        'Only one promo code per order [src: checkout/promotions.md]',
        'Discounts never apply to shipping or gift cards [src: checkout/cart-totals.md]',
        'Codes are case-insensitive [assumed]',
      ],
      edgeCases: [
        'Cart total drops below the code minimum after removing an item',
        'Code expires while the shopper is on the payment step',
        'Code entered with leading or trailing spaces',
      ],
      negativeCases: [
        'Expired code', 'Code for a different region', 'Code used more times than its limit allows', 'Empty code submitted',
      ],
      permissions: ['Guests and signed-in shoppers can both apply codes [ticket]', 'Staff-only codes are rejected for shoppers [unclear]'],
      crossFlow: ['Order confirmation email', 'Refunds pro-rate the discount [src: checkout/cart-totals.md]'],
      openQuestions: ['Should a staff-only code show a different message than an invalid one?'],
    },
    cases: [
      { title: 'Apply a valid percentage promo code on the cart page', preconditions: 'Signed-in shopper with one tent ($249.00) in the cart. Code SUMMIT10 is active.', steps: [
        { action: 'Open the cart page', expected: 'Cart shows the tent and a "Promo code" field' },
        { action: 'Enter SUMMIT10 and click Apply', expected: 'A "Promo SUMMIT10 −$24.90" line appears in the summary' },
        { action: 'Check the order total', expected: 'Total is reduced by $24.90; shipping and tax lines are unchanged' },
      ] },
      { title: 'Expired promo code is rejected with a clear message', preconditions: 'Code WINTER23 expired yesterday.', steps: [
        { action: 'Enter WINTER23 on the cart page and click Apply', expected: '"This code is not valid" appears under the field' },
        { action: 'Check the order total', expected: 'Total is unchanged and no discount line is shown' },
      ] },
      { title: 'Only one promo code can be active per order', preconditions: 'SUMMIT10 is applied to the cart. FREESTOVE is also active.', steps: [
        { action: 'Enter FREESTOVE and click Apply', expected: 'FREESTOVE replaces SUMMIT10; only one discount line is shown' },
        { action: 'Proceed to the payment step', expected: 'Payment summary shows FREESTOVE only' },
      ] },
      { title: 'Promo discount does not apply to shipping or gift cards', preconditions: 'Cart contains a $50 gift card and a $120 backpack.', steps: [
        { action: 'Apply SUMMIT10', expected: 'Discount is $12.00 (10% of the backpack only)' },
        { action: 'Select express shipping', expected: 'Shipping cost is not discounted' },
      ] },
      { title: 'Remove an applied promo code', preconditions: 'SUMMIT10 is applied.', steps: [
        { action: 'Click the remove (x) icon next to the promo line', expected: 'Discount line disappears and the total returns to the original amount' },
      ] },
      { title: 'Promo code entered with surrounding spaces and lower case is accepted', preconditions: 'Code SUMMIT10 is active.', steps: [
        { action: 'Enter "  summit10 " and click Apply', expected: 'Code is accepted and shown as SUMMIT10' },
      ] },
      { title: 'Discount carries through to the order confirmation email', preconditions: 'Order placed with SUMMIT10 applied.', steps: [
        { action: 'Open the confirmation email in the test inbox (mail.example.com)', expected: 'Email lists "Promo SUMMIT10 −$24.90" and the discounted total' },
      ] },
    ],
    bugs: [
      { title: 'Expired promo code is accepted when it expires during checkout', severity: 'High',
        preconditions: 'Code FLASH5 expires at 12:00 UTC. Shopper applied it at 11:58.',
        repro: ['Apply FLASH5 on the cart page at 11:58 UTC', 'Wait until 12:01 UTC on the payment step', 'Click "Place order"'],
        expected: 'The order is blocked with "Your promo code has expired" and the total is recalculated.',
        actual: 'The order is placed with the 5% discount applied after the code expired.',
        fix: 'Re-validate the promo code in OrderService.place() before charging, not only when it is applied.' },
      { title: 'Discount line shows wrong amount when the cart has a gift card', severity: 'Medium',
        preconditions: 'Cart contains a $50 gift card and a $120 backpack.',
        repro: ['Apply SUMMIT10', 'Read the discount line in the order summary'],
        expected: 'Discount line shows −$12.00 (10% of the backpack only).',
        actual: 'Discount line shows −$17.00 although the total is correctly reduced by $12.00.',
        fix: 'Build the summary line from the same eligible-subtotal value PromoService uses.' },
      { title: 'Promo field error message is not announced by screen readers', severity: 'Low',
        preconditions: 'Screen reader enabled.',
        repro: ['Enter an invalid code', 'Click Apply'],
        expected: 'The error is announced (aria-live region).',
        actual: 'The error appears visually but is not announced.',
        fix: 'Render the error inside an aria-live="polite" region.' },
    ],
  },
  1013: {
    kbFiles: ['accounts/address-book.md', 'checkout/shipping.md'],
    codeBehavior: [
      'AddressBook allows up to 10 saved addresses per account.',
      'The first saved address becomes the default automatically.',
      'Postal codes are validated per country using the shipping rules table.',
    ],
    analysis: {
      module: 'Accounts',
      feature: 'Address book',
      summary: 'Signed-in shoppers can save the shipping address they enter at checkout and pick it next time. They can also edit, delete and choose a default address from My Account.',
      happyPath: 'At checkout tick "Save this address", place the order; next checkout shows the saved address preselected.',
      acceptanceCriteria: [
        'A "Save this address" checkbox appears for signed-in shoppers [ticket]',
        'Saved addresses appear in My Account → Addresses [ticket]',
        'One address can be marked as the default [ticket]',
        'A maximum of 10 addresses can be saved [src: accounts/address-book.md]',
      ],
      businessRules: ['The first address saved becomes the default [src: accounts/address-book.md]', 'Deleting the default promotes the most recent address [assumed]'],
      edgeCases: ['Saving the 11th address', 'Editing an address used by an order still in transit', 'Two browser tabs editing the same address'],
      negativeCases: ['Invalid postal code for the selected country', 'Required fields left blank'],
      permissions: ['Guests never see the save checkbox [ticket]'],
      crossFlow: ['Checkout shipping step', 'Returns label uses the order address, not the address book [src: checkout/shipping.md]'],
      openQuestions: ['Should deleting an address that was used on an open order be blocked?'],
    },
    cases: [
      { title: 'Save a new shipping address during checkout', preconditions: 'Signed-in shopper with no saved addresses.', steps: [
        { action: 'Enter a shipping address and tick "Save this address"', expected: 'Checkbox is ticked' },
        { action: 'Place the order', expected: 'Order confirmation is shown' },
        { action: 'Open My Account → Addresses', expected: 'The address is listed and marked as Default' },
      ] },
      { title: 'Saved default address is preselected at the next checkout', preconditions: 'Shopper has one default address.', steps: [
        { action: 'Add an item and start checkout', expected: 'The default address is preselected on the shipping step' },
      ] },
      { title: 'Cannot save more than 10 addresses', preconditions: 'Shopper already has 10 saved addresses.', steps: [
        { action: 'Open My Account → Addresses → Add address', expected: 'A message says the limit of 10 addresses is reached' },
      ] },
      { title: 'Invalid postal code is rejected', preconditions: 'Country set to Canada.', steps: [
        { action: 'Enter postal code 12345 and save', expected: '"Enter a valid postal code" appears and the address is not saved' },
      ] },
      { title: 'Guest checkout does not offer to save the address', preconditions: 'Not signed in.', steps: [
        { action: 'Start checkout as a guest', expected: 'The "Save this address" checkbox is not shown' },
      ] },
    ],
    bugs: [],
  },
  1022: {
    kbFiles: ['catalog/inventory.md', 'notifications/email.md'],
    codeBehavior: [
      'Alerts are stored per variant (size/colour), not per product.',
      'The restock job sends at most one email per alert, then deletes the alert.',
    ],
    analysis: {
      module: 'Catalog',
      feature: 'Back-in-stock alerts',
      summary: 'When a product variant is out of stock, shoppers can leave an email address and get one email when it is back.',
      happyPath: 'Open an out-of-stock jacket size, click "Email me when it is back", enter an address; after restock one email arrives.',
      acceptanceCriteria: ['"Email me" button replaces "Add to cart" for out-of-stock variants [ticket]', 'One email per alert after restock [src: notifications/email.md]'],
      businessRules: ['Alerts are per variant [src: catalog/inventory.md]', 'Alerts expire after 90 days [assumed]'],
      edgeCases: ['Variant restocked with quantity 1 and two alerts', 'Shopper subscribes twice'],
      negativeCases: ['Invalid email address'],
      permissions: ['Guests can subscribe with any email [ticket]'],
      crossFlow: ['Unsubscribe link in the email'],
      openQuestions: [],
    },
    cases: [
      { title: 'Subscribe to a back-in-stock alert for an out-of-stock size', preconditions: 'Rain jacket size M has 0 stock.', steps: [
        { action: 'Open the rain jacket and choose size M', expected: '"Email me when it is back" is shown instead of "Add to cart"' },
        { action: 'Enter shopper@example.com and submit', expected: 'Confirmation "We will email you" is shown' },
      ] },
      { title: 'Restock sends exactly one email per alert', preconditions: 'One alert exists for size M.', steps: [
        { action: 'Restock size M in the back office', expected: 'One email arrives at shopper@example.com' },
        { action: 'Run the restock job again', expected: 'No second email is sent' },
      ] },
      { title: 'Invalid email is rejected', preconditions: 'Size M is out of stock.', steps: [
        { action: 'Enter "shopper@" and submit', expected: '"Enter a valid email address" is shown' },
      ] },
    ],
    bugs: [
      { title: 'Two alerts for the same variant send duplicate emails', severity: 'Medium',
        preconditions: 'Shopper subscribed twice to size M with the same address.',
        repro: ['Subscribe to size M', 'Subscribe again with the same email', 'Restock size M'],
        expected: 'One email is sent.', actual: 'Two identical emails are sent.',
        fix: 'Add a unique index on (variantId, email) and upsert on subscribe.' },
    ],
  },
  1031: {
    kbFiles: ['returns/policy.md', 'returns/carriers.md'],
    codeBehavior: ['Labels are generated through the carrier sandbox (carrier.example.com).', 'Returns are allowed within 30 days of delivery.'],
    analysis: {
      module: 'Returns',
      feature: 'Prepaid returns label',
      summary: 'From an order, shoppers pick items to return and download a prepaid PDF label.',
      happyPath: 'Open a delivered order, choose Return items, pick a reason, download the label.',
      acceptanceCriteria: ['Label available within 30 days of delivery [src: returns/policy.md]', 'Label is a PDF with a tracking number [ticket]'],
      businessRules: ['Final-sale items cannot be returned [src: returns/policy.md]'],
      edgeCases: ['Day 30 exactly', 'Partial return of a bundle'],
      negativeCases: ['Order not delivered yet', 'Final-sale item'],
      permissions: ['Only the order owner can create a label [ticket]'],
      crossFlow: ['Refund status timeline'],
      openQuestions: ['Can a label be regenerated if it is lost?'],
    },
    cases: [
      { title: 'Create a prepaid returns label for a delivered order', preconditions: 'Order #1031-A delivered 5 days ago.', steps: [
        { action: 'Open the order and click Return items', expected: 'Return form lists the order items' },
        { action: 'Pick the sleeping bag and the reason "Too small"', expected: 'Continue is enabled' },
        { action: 'Click Get label', expected: 'A PDF label with a tracking number downloads' },
      ] },
      { title: 'Final-sale items cannot be selected for return', preconditions: 'Order contains a final-sale headlamp.', steps: [
        { action: 'Open Return items', expected: 'The headlamp is disabled with the note "Final sale"' },
      ] },
    ],
    bugs: [],
  },
}

// Generic content for tickets that don't need a hand-written script.
function generic(wi: DemoWorkItem): StoryContent {
  const area = wi.area.split('\\').pop() ?? 'Storefront'
  return {
    kbFiles: [`${area.toLowerCase()}/overview.md`, 'glossary.md'],
    codeBehavior: [`${area} changes are behind the feature flag storefront.${area.toLowerCase()}.v2.`],
    analysis: {
      module: area,
      feature: wi.title,
      summary: `${wi.title}. The change is limited to the ${area} area of the Contoso Outdoor web shop.`,
      happyPath: `A signed-in shopper completes "${wi.title.toLowerCase()}" without errors.`,
      acceptanceCriteria: [`${wi.title} works for signed-in shoppers [ticket]`, 'Existing behaviour is unchanged when the flag is off [assumed]'],
      businessRules: [`Follows the ${area} rules in the knowledgebase [src: ${area.toLowerCase()}/overview.md]`],
      edgeCases: ['Slow network', 'Session expires mid-flow'],
      negativeCases: ['Invalid input is rejected with a clear message'],
      permissions: ['Guests see the read-only version [unclear]'],
      crossFlow: ['Order confirmation email'],
      openQuestions: [],
    },
    cases: [
      { title: `${wi.title}: main flow`, preconditions: 'Signed-in shopper, feature flag on.', steps: [
        { action: `Open the ${area} page`, expected: 'Page loads without errors' },
        { action: `Complete: ${wi.title.toLowerCase()}`, expected: 'The change is saved and confirmed on screen' },
      ] },
      { title: `${wi.title}: invalid input`, preconditions: 'Signed-in shopper.', steps: [
        { action: 'Submit the form with a required field empty', expected: 'A field-level error is shown' },
      ] },
      { title: `${wi.title}: feature flag off`, preconditions: 'Feature flag off.', steps: [
        { action: `Open the ${area} page`, expected: 'The previous behaviour is shown' },
      ] },
    ],
    bugs: [
      { title: `${wi.title}: error message overlaps the button on small screens`, severity: 'Low',
        preconditions: 'Viewport 360px wide.', repro: ['Trigger a validation error'], expected: 'Message wraps above the button.',
        actual: 'Message overlaps the button.', fix: 'Let the message container wrap.' },
    ],
  }
}

export function contentFor(workItemId: number): StoryContent {
  const wi = workItem(workItemId) ?? { id: workItemId, title: `Work item ${workItemId}`, workItemType: 'User Story', state: 'New', assignedTo: 'Dana Reyes', area: 'Storefront\\General' }
  return RICH[workItemId] ?? generic(wi)
}

// ── Knowledgebase documents ───────────────────────────────────────────────────
export const KB_DOCS: { folderPath: string | null; fileName: string; chunks: number; size: number; body: string }[] = [
  { folderPath: 'checkout', fileName: 'promotions.md', chunks: 6, size: 8_420, body: 'Promo codes: one code per order. Percentage and fixed-amount codes apply to the merchandise subtotal only. Codes are validated when applied and again when the order is placed.' },
  { folderPath: 'checkout', fileName: 'cart-totals.md', chunks: 4, size: 5_210, body: 'Order total = merchandise subtotal − discounts + shipping + tax. Gift cards and shipping are never discounted. Refunds pro-rate discounts across items.' },
  { folderPath: 'checkout', fileName: 'shipping.md', chunks: 5, size: 6_980, body: 'Standard (3–5 days) and express (1–2 days). Free standard shipping over $75. Postal codes are validated per country.' },
  { folderPath: 'checkout', fileName: 'payments.md', chunks: 7, size: 9_115, body: 'Cards, gift cards and wallet payments through the payment sandbox at pay.example.com. Split payment: gift card first, remainder on card.' },
  { folderPath: 'accounts', fileName: 'address-book.md', chunks: 3, size: 3_860, body: 'Up to 10 saved addresses. The first becomes the default. Addresses are copied onto orders, so later edits do not change past orders.' },
  { folderPath: 'accounts', fileName: 'order-history.md', chunks: 3, size: 4_020, body: 'Order history shows 20 orders per page, newest first, including refunded and cancelled orders.' },
  { folderPath: 'catalog', fileName: 'inventory.md', chunks: 4, size: 4_770, body: 'Stock is tracked per variant (size, colour). Back-in-stock alerts are stored per variant.' },
  { folderPath: 'catalog', fileName: 'filters.md', chunks: 2, size: 2_480, body: 'Filters: category, brand, price, rating, size. The last selection is remembered per shopper for 30 days.' },
  { folderPath: 'returns', fileName: 'policy.md', chunks: 5, size: 6_300, body: 'Returns within 30 days of delivery. Final-sale items cannot be returned. Prepaid labels are free for members.' },
  { folderPath: 'returns', fileName: 'carriers.md', chunks: 2, size: 2_150, body: 'Return labels are created in the carrier sandbox (carrier.example.com) and include a tracking number.' },
  { folderPath: 'notifications', fileName: 'email.md', chunks: 3, size: 3_400, body: 'Transactional emails: order confirmation, shipping, back-in-stock, refund issued. All test mail goes to mail.example.com.' },
  { folderPath: null, fileName: 'glossary.md', chunks: 2, size: 1_980, body: 'SKU: stock keeping unit. Variant: a size/colour combination of a product. Member: a shopper in the free Trail Club loyalty program.' },
]

// ── Settings ──────────────────────────────────────────────────────────────────
export const PROVIDERS = ['ClaudeCli', 'Anthropic', 'AzureOpenAI', 'OpenAICompatible', 'Ollama', 'CopilotCli', 'CursorCli']

export const CONFIG: Record<string, string | boolean> = {
  'ado.organization': ORG,
  'ado.project': PROJECT,
  'ado.pat.set': true,
  'ado.repository': REPO,
  'ado.default_branch': 'main',
  'anthropic.api_key.set': true,
  'anthropic.model': 'claude-sonnet-4-5',
  'azure_openai.endpoint': 'https://contoso-demo.openai.example.com',
  'azure_openai.api_key.set': true,
  'azure_openai.deployment': 'gpt-4o-demo',
  'openai.base_url': 'https://models.example.com/v1',
  'openai.api_key.set': true,
  'openai.model': 'gpt-4o-mini',
  'ollama.base_url': 'http://ollama.example.com:11434',
  'ollama.api_key.set': false,
  'ollama.model': 'llama3.1:8b',
  'claude_cli.path': 'claude',
  'claude_cli.model': 'sonnet',
  'claude_cli.effort': 'medium',
  'claude_cli.timeout_seconds': '900',
  'copilot_cli.path': 'copilot',
  'copilot_cli.model': 'gpt-5',
  'copilot_cli.context': '128k',
  'copilot_cli.effort': 'medium',
  'copilot_cli.timeout_seconds': '900',
  'cursor_cli.path': 'agent',
  'cursor_cli.model': 'auto',
  'cursor_cli.context': '200k',
  'cursor_cli.effort': 'medium',
  'cursor_cli.timeout_seconds': '900',
  'defaults.test_plan_id': '5001',
  'defaults.test_suite_id': '5012',
  'reports.default_boards': 'Storefront\\Checkout;Storefront\\Catalog',
  'reports.schedule_enabled': true,
  'reports.default_range_days': '7',
  'reports.team_name': 'Storefront QA',
  'reports.ticket_types': 'User Story;Bug',
  'reports.date_filter_fields': 'Changed',
  'find_bugs.verify_detail': 'standard',
  'find_bugs.verify_step_scope': 'all',
  'find_bugs.bug_from_case_mode': 'draft',
  'teams.webhook_url.set': false,
  'teams.template': 'compact',
  'qaloop.poll_interval_minutes': '15',
  'qaloop.report_provider': 'allure',
  'qaloop.activity_enabled': true,
  'qaloop.default_repository': REPO,
  'qaloop.default_branch': 'main',
  'qaloop.default_plan_id': '5001',
  'qaloop.default_suite_id': '5012',
  'qaloop.automation_root': 'automation/',
  'qaloop.automation_pipeline_url': 'https://ci.example.com/storefront/automation',
  'qaloop.automation_base_branch': 'main',
}

export const TEST_PLANS = [
  { id: 5001, name: 'Storefront regression' },
  { id: 5002, name: 'Checkout v2 release' },
  { id: 5003, name: 'Returns pilot' },
]
export const TEST_SUITES: Record<number, { id: number; name: string; parentId?: number | null }[]> = {
  5001: [
    { id: 5010, name: 'Storefront regression', parentId: null },
    { id: 5011, name: 'Catalog', parentId: 5010 },
    { id: 5012, name: 'Checkout', parentId: 5010 },
    { id: 5013, name: 'Accounts', parentId: 5010 },
    { id: 5014, name: 'Returns', parentId: 5010 },
  ],
  5002: [
    { id: 5020, name: 'Checkout v2 release', parentId: null },
    { id: 5021, name: 'Promo codes', parentId: 5020 },
    { id: 5022, name: 'Guest checkout', parentId: 5020 },
  ],
  5003: [
    { id: 5030, name: 'Returns pilot', parentId: null },
    { id: 5031, name: 'Labels', parentId: 5030 },
  ],
}

// ── Automation (QA Loop / Scripts Board) ─────────────────────────────────────
export const AUTOMATION_UNITS = [
  { slug: 'checkout', displayName: 'Checkout', parentShell: null, label: 'Checkout', routePath: '/checkout', frontendPath: 'src/features/checkout', sourceDirs: ['src/features/checkout', 'api/Checkout'] },
  { slug: 'catalog', displayName: 'Catalog', parentShell: null, label: 'Catalog', routePath: '/shop', frontendPath: 'src/features/catalog', sourceDirs: ['src/features/catalog', 'api/Catalog'] },
  { slug: 'accounts', displayName: 'Accounts', parentShell: null, label: 'Accounts', routePath: '/account', frontendPath: 'src/features/accounts', sourceDirs: ['src/features/accounts', 'api/Accounts'] },
  { slug: 'returns', displayName: 'Returns', parentShell: 'accounts', label: 'Accounts › Returns', routePath: '/account/returns', frontendPath: 'src/features/returns', sourceDirs: ['src/features/returns', 'api/Returns'] },
]

export const SPEC_FILES: { path: string; module: string; type: string; level: string; bucket: string | null; tc: number | null; draft: number | null; tags: string[]; state: string }[] = [
  { path: 'automation/checkout/promo-codes.contract.spec.ts', module: 'checkout', type: 'api', level: 'Contract', bucket: 'rich', tc: 2101, draft: 301, tags: ['@smoke'], state: 'linked' },
  { path: 'automation/checkout/promo-codes.endpoint.spec.ts', module: 'checkout', type: 'api', level: 'Endpoint', bucket: 'rich', tc: 2102, draft: 302, tags: ['@regression'], state: 'linked' },
  { path: 'automation/checkout/place-order.workflow.spec.ts', module: 'checkout', type: 'api', level: 'Workflow', bucket: 'thin', tc: 2103, draft: 303, tags: ['@smoke', '@critical'], state: 'linked' },
  { path: 'automation/checkout/guest-checkout.ui.spec.ts', module: 'checkout', type: 'ui', level: 'Ui', bucket: 'gap', tc: 2104, draft: 311, tags: ['@ui'], state: 'linked' },
  { path: 'automation/checkout/shipping-rates.endpoint.spec.ts', module: 'checkout', type: 'api', level: 'Endpoint', bucket: 'rich', tc: 2105, draft: null, tags: ['@regression'], state: 'orphan_db' },
  { path: 'automation/catalog/filters.endpoint.spec.ts', module: 'catalog', type: 'api', level: 'Endpoint', bucket: 'rich', tc: 2111, draft: 321, tags: ['@regression'], state: 'linked' },
  { path: 'automation/catalog/back-in-stock.workflow.spec.ts', module: 'catalog', type: 'api', level: 'Workflow', bucket: 'gap', tc: 2112, draft: 322, tags: ['@regression'], state: 'linked' },
  { path: 'automation/catalog/product-page.ui.spec.ts', module: 'catalog', type: 'ui', level: 'Ui', bucket: 'thin', tc: 2113, draft: 323, tags: ['@ui', '@smoke'], state: 'linked' },
  { path: 'automation/catalog/compare.ui.spec.ts', module: 'catalog', type: 'ui', level: 'Ui', bucket: null, tc: null, draft: null, tags: ['@ui'], state: 'no_meta' },
  { path: 'automation/accounts/address-book.contract.spec.ts', module: 'accounts', type: 'api', level: 'Contract', bucket: 'rich', tc: 2121, draft: 331, tags: ['@regression'], state: 'linked' },
  { path: 'automation/accounts/order-history.endpoint.spec.ts', module: 'accounts', type: 'api', level: 'Endpoint', bucket: 'thin', tc: 2122, draft: 332, tags: ['@regression'], state: 'linked' },
  { path: 'automation/accounts/wishlist-share.ui.spec.ts', module: 'accounts', type: 'ui', level: 'Ui', bucket: 'gap', tc: null, draft: 333, tags: ['@ui'], state: 'orphan_disk' },
  { path: 'automation/returns/label.workflow.spec.ts', module: 'returns', type: 'api', level: 'Workflow', bucket: 'gap', tc: 2131, draft: 341, tags: ['@critical'], state: 'linked' },
  { path: 'automation/returns/return-form.ui.spec.ts', module: 'returns', type: 'ui', level: 'Ui', bucket: 'thin', tc: 2132, draft: 342, tags: ['@ui'], state: 'linked' },
]

export function specCode(path: string): string {
  const name = path.split('/').pop()?.replace(/\.spec\.ts$/, '') ?? 'spec'
  const ui = path.includes('.ui.')
  return ui
    ? `// @meta ${JSON.stringify({ module: path.split('/')[1], type: 'ui', level: 'Ui' })}
import { test, expect } from '@playwright/test'

test.describe('${name}', () => {
  test('loads and completes the main flow', async ({ page }) => {
    await page.goto('https://shop.example.com${path.includes('checkout') ? '/checkout' : path.includes('returns') ? '/account/returns' : '/shop'}')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.getByRole('button', { name: /continue/i }).click()
    await expect(page.getByText(/saved|confirmed|added/i)).toBeVisible()
  })
})
`
    : `// @meta ${JSON.stringify({ module: path.split('/')[1], type: 'api' })}
import { test, expect } from '@playwright/test'

const BASE = process.env.API_BASE ?? 'https://api.example.com/storefront'

test.describe('${name}', () => {
  test('returns 200 and the documented shape', async ({ request }) => {
    const res = await request.get(\`\${BASE}/${name.split('.')[0]}\`)
    expect(res.status()).toBe(200)
    const body = await res.json()
    expect(body).toHaveProperty('items')
  })

  test('rejects an unauthenticated call', async ({ request }) => {
    const res = await request.get(\`\${BASE}/${name.split('.')[0]}\`, { headers: { Authorization: '' } })
    expect(res.status()).toBe(401)
  })
})
`
}
