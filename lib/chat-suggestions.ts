export type ChatSuggestionGroup = {
  id: string;
  label: string;
  icon: string;
  topic: string;
  prompts: string[];
};

export const CHAT_SUGGESTIONS: ChatSuggestionGroup[] = [
  {
    id: "churn",
    label: "Churn & refunds",
    icon: "logout",
    topic: "refund_churn",
    prompts: [
      "Cancel my subscription immediately!",
      "I want a refund for last month's charge",
      "I'm switching to a competitor unless billing is fixed",
    ],
  },
  {
    id: "checkout",
    label: "Checkout errors",
    icon: "shopping_cart",
    topic: "checkout_errors",
    prompts: [
      "Payment gateway timeout during checkout",
      "Checkout failed at step 3 with unknown error",
      "My card was declined but money left my account",
    ],
  },
  {
    id: "billing",
    label: "Billing",
    icon: "receipt",
    topic: "billing",
    prompts: [
      "Why was I charged twice this month?",
      "I don't understand the invoice breakdown",
      "My plan says $29 but I was billed $49",
    ],
  },
  {
    id: "password",
    label: "Password reset",
    icon: "key",
    topic: "password_reset",
    prompts: [
      "I forgot my password and the reset email never arrived",
      "Password reset link expired, need a new one",
      "Can't log in after changing my password",
    ],
  },
  {
    id: "feature",
    label: "Feature requests",
    icon: "lightbulb",
    topic: "feature_request",
    prompts: [
      "Can you add Slack integration?",
      "I'd love CSV export for analytics",
      "Is there a webhook API for alerts?",
    ],
  },
  {
    id: "quality",
    label: "Product issues",
    icon: "bug_report",
    topic: "product_quality",
    prompts: [
      "The app is extremely slow today",
      "Search is broken and returns no results",
      "Nothing works after the latest update",
    ],
  },
  {
    id: "praise",
    label: "Positive feedback",
    icon: "thumb_up",
    topic: "support_success",
    prompts: [
      "Thanks, that fixed my issue!",
      "I love this product, it's amazing!",
      "Perfect support — problem resolved",
    ],
  },
  {
    id: "security",
    label: "Security",
    icon: "shield",
    topic: "security",
    prompts: [
      "Is my data GDPR compliant?",
      "How do you store customer PII?",
      "Do you have SOC2 certification?",
    ],
  },
];
