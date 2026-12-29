export const samples = [
  {
    id: 'bakery',
    label: 'Bakery website',
    tag: 'Vague website request',
    original:
      'Hi, can you build a modern website for my bakery quickly? We need it live before next month. Also keep it simple so customers can find us.',
    confirmed: [
      { label: 'Project type', quote: 'website for my bakery' },
      { label: 'User goal', quote: 'so customers can find us' },
      { label: 'Target window', quote: 'live before next month' },
    ],
    unclear: [
      {
        label: 'Design style',
        quote: 'modern',
        chip: 'needs references',
        why: 'Subjective. Needs visual references or concrete layout rules.',
      },
      {
        label: 'Complexity',
        quote: 'simple',
        chip: 'needs page scope',
        why: 'Does not specify page count or feature limits.',
      },
      {
        label: 'Timeline',
        quote: 'quickly',
        chip: 'needs a date',
        why: 'A feeling, not a date. The exact launch day is still open.',
      },
    ],
    missing: [
      'Exact number of pages or sections',
      'Required features — menu, map, contact form, ordering?',
      'Content ownership: photos, text, and logo',
      'Domain and hosting ownership',
      'Definition of done and revision limits',
    ],
    brief: [
      {
        label: 'Project goal',
        value: 'Build a website so customers can find the bakery.',
        quote: 'so customers can find us',
      },
      { label: 'Pages / structure', value: 'To be confirmed', pending: true },
      { label: 'Core features', value: 'To be confirmed', pending: true },
      { label: 'Content & assets owner', value: 'To be confirmed', pending: true },
      {
        label: 'Target launch',
        value: 'To be confirmed (client mentioned “before next month”)',
        pending: true,
      },
      { label: 'Definition of done', value: 'To be confirmed', pending: true },
    ],
    checklist: [
      { text: 'Confirm exact page and section list', pending: true },
      { text: 'Confirm required features and integrations', pending: true },
      { text: 'Agree who supplies photos, text, and logo', pending: true },
      { text: 'Confirm domain and hosting owner', pending: true },
      { text: 'Convert “before next month” into an exact launch date', pending: true },
      { text: 'Define revision limit and completion checklist', pending: true },
    ],
    questions: [
      {
        priority: 'High',
        text: 'Which specific pages or features do you need — for example menu, location map, contact form, or online ordering?',
      },
      {
        priority: 'High',
        text: 'What is the exact calendar date you need the website to go live?',
      },
      {
        priority: 'Medium',
        text: 'Will you provide the bakery text, logo, and photos, or should we plan content creation?',
      },
      {
        priority: 'Medium',
        text: 'Who will own and manage the domain and hosting?',
      },
      {
        priority: 'Low',
        text: 'Can you share 1–2 websites you like so we know what “modern” and “simple” mean to you?',
      },
    ],
  },
  {
    id: 'fitness',
    label: 'Gym mobile app',
    tag: 'Mobile app request',
    original:
      'Need a simple fitness app for our gym. Should have login, workout plans and payments maybe. Want it on iOS and Android soon. We can share logo and photos.',
    confirmed: [
      { label: 'Product type', quote: 'fitness app for our gym' },
      { label: 'Platforms', quote: 'on iOS and Android' },
      { label: 'Available assets', quote: 'We can share logo and photos' },
    ],
    unclear: [
      {
        label: 'Scope',
        quote: 'simple',
        chip: 'needs feature scope',
        why: 'Login, plans, and payments are already several features.',
      },
      {
        label: 'Payment scope',
        quote: 'payments maybe',
        chip: 'needs a decision',
        why: '“Maybe” is not a decision. Payment model and provider are open.',
      },
      {
        label: 'Timeline',
        quote: 'soon',
        chip: 'needs a date',
        why: 'No milestone date or release target is given.',
      },
    ],
    missing: [
      'Exact list of member and admin features',
      'Subscription or one-time payment model',
      'Who creates workout plan content',
      'App Store and Play Store account ownership',
      'Launch date, budget, and definition of done',
    ],
    brief: [
      {
        label: 'Project goal',
        value: 'Fitness app for gym members on iOS and Android.',
        quote: 'fitness app for our gym',
      },
      { label: 'Core features', value: 'To be confirmed', pending: true },
      { label: 'Platforms', value: 'iOS and Android.', quote: 'on iOS and Android' },
      { label: 'Content & assets owner', value: 'Client can share logo and photos.', quote: 'We can share logo and photos' },
      { label: 'Target launch', value: 'To be confirmed', pending: true },
      { label: 'Definition of done', value: 'To be confirmed', pending: true },
    ],
    checklist: [
      { text: 'Confirm member features vs. admin features', pending: true },
      { text: 'Decide payment model and provider', pending: true },
      { text: 'Clarify who writes workout plan content', pending: true },
      { text: 'Confirm App Store and Play Store account owner', pending: true },
      { text: 'Set an exact release date and QA checklist', pending: true },
      { text: 'Confirm logo and photo files and usage rights', pending: false },
    ],
    questions: [
      {
        priority: 'High',
        text: 'What exactly should members be able to do in the app, and what should gym admins manage?',
      },
      {
        priority: 'High',
        text: 'Do you want one-time payments or monthly subscriptions — and which payment provider do you prefer?',
      },
      {
        priority: 'High',
        text: 'What is the exact target date for release on both app stores?',
      },
      {
        priority: 'Medium',
        text: 'Who will write and update the workout plans?',
      },
      {
        priority: 'Low',
        text: 'Can you share the brand colors and 1–2 fitness apps you like?',
      },
    ],
  },
  {
    id: 'store',
    label: 'Clothing store',
    tag: 'E-commerce request',
    original:
      'Build an online store for my clothing brand with all features. It should look premium and be fast. Need it next week. We will add products later.',
    confirmed: [
      { label: 'Project type', quote: 'online store for my clothing brand' },
      { label: 'Product data', quote: 'We will add products later' },
    ],
    unclear: [
      {
        label: 'Scope',
        quote: 'all features',
        chip: 'needs a feature list',
        why: 'Unlimited scope. Needs a concrete feature list.',
      },
      {
        label: 'Visual style',
        quote: 'premium',
        chip: 'needs references',
        why: 'Subjective. Needs references, fonts, and layout direction.',
      },
      {
        label: 'Timeline',
        quote: 'next week',
        chip: 'needs a reality check',
        why: 'A full store in one week needs a reality check on scope.',
      },
    ],
    missing: [
      'Payment methods and checkout provider',
      'Product count and product variant structure',
      'Shipping, tax, returns, and inventory rules',
      'Product photography and copy ownership',
      'Budget, launch date, and definition of done',
    ],
    brief: [
      {
        label: 'Project goal',
        value: 'Online store for a clothing brand.',
        quote: 'online store for my clothing brand',
      },
      { label: 'Pages / structure', value: 'To be confirmed', pending: true },
      { label: 'Core features', value: 'To be confirmed', pending: true },
      { label: 'Product data', value: 'Client will add products later.', quote: 'We will add products later' },
      { label: 'Target launch', value: 'To be confirmed', pending: true },
      { label: 'Definition of done', value: 'To be confirmed', pending: true },
    ],
    checklist: [
      { text: 'Define product, cart, and checkout scope', pending: true },
      { text: 'Choose payment provider and methods', pending: true },
      { text: 'Confirm shipping, tax, returns, and inventory rules', pending: true },
      { text: 'Confirm who provides product photos and copy', pending: true },
      { text: 'Agree realistic launch date and budget', pending: true },
      { text: 'Set product upload format and handover checklist', pending: true },
    ],
    questions: [
      {
        priority: 'High',
        text: 'What is the exact list of features needed for launch — for example product search, filters, reviews, or discount codes?',
      },
      {
        priority: 'High',
        text: 'Which payment methods should checkout support, and do you already have a payment account?',
      },
      {
        priority: 'High',
        text: 'How many products and variants will you launch with, and what is the exact launch date?',
      },
      {
        priority: 'Medium',
        text: 'Who will provide product photos, prices, descriptions, and sizing information?',
      },
      {
        priority: 'Low',
        text: 'Can you share 2–3 online stores you like to define what “premium” means?',
      },
    ],
  },
]

export const priorityStyles = {
  High: 'bg-missing-bg text-missing',
  Medium: 'bg-unclear-bg text-unclear',
  Low: 'bg-confirmed-bg text-confirmed',
}
