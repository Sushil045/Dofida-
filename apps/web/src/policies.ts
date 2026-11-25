export const policies = {
  privacy: {
    title: "Privacy",
    intro: "How Dofida uses the information you share when you enquire, sign in, or work on a project.",
    sections: [
      ["Information you share", "An enquiry can include your contact details and project description. A client project can include your account details, brief, uploaded assets, feedback, meeting requests and approval history. Share only information needed for the project."],
      ["How we use it", "We use this information to respond to enquiries, quote and carry out projects, manage access, provide support, and record approvals, payments and deliveries."],
      ["Drafts and sign-in", "The Start a Project tool can save a draft in your browser and download a copy. Reviewing a draft does not submit it to Dofida. A configured client portal uses essential session cookies to keep you signed in and protect account actions."],
      ["Providers and project access", "Where enabled, services such as hosting, authentication, email, file storage and payments help us operate the site. Hosted checkout handles payment details and Dofida uses payment references and status to manage balances and release files. Project access is limited to authorized people."],
      ["Retention and requests", "Retention depends on the purpose of the information, the project agreement and recordkeeping obligations. Contact Dofida to request access, a correction or deletion, or to raise a privacy concern. We may need to verify your identity before acting."],
    ],
    contact: "Ask a privacy question",
  },
  terms: {
    title: "Terms",
    intro: "How to start a Dofida project, agree the scope, review work and receive the final files.",
    sections: [
      ["Project agreement", "A brief is a starting point. The approved proposal sets the project scope, fees, milestones, review rounds, deliverables and usage terms. Starting prices are indicative until your proposal is agreed."],
      ["Materials and decisions", "Provide accurate product information and materials you are authorized to share. Identify any required product claims or licensing restrictions. We use your approved brief and feedback to develop and revise the work."],
      ["Changes and approvals", "Use the agreed review process to request changes or approve a specific version. If you request work outside the agreed scope, Dofida can quote that work separately for approval."],
      ["Payment and handover", "Any deposit and final balance follow the agreed proposal. Final files are released after the relevant approval and payment verification. File formats, editable source files, third-party licenses and usage rights follow the proposal."],
      ["Questions and applicable rights", "Use your project reference when contacting the studio about scope or delivery. Rights that apply under law continue to apply."],
    ],
    contact: "Ask about project terms",
  },
  refunds: {
    title: "Refunds",
    intro: "How to raise a cancellation, payment or delivery issue for a Dofida project.",
    sections: [
      ["Before work begins", "Contact the studio as soon as possible if you need to cancel or change a confirmed project. Include the project reference and the reason for the request."],
      ["After work begins", "We review the agreed proposal, payments received, work completed and any agreed third-party commitments. Custom project stages and already delivered work can affect the outcome."],
      ["Payment or delivery issues", "For a duplicate payment, incorrect charge, missing delivery or files that do not match the agreed scope, tell us promptly. Include the relevant payment reference or file name. Keep full payment card details out of your message."],
      ["Review and next steps", "The studio will review the request and explain the proposed resolution. If a refund is approved, we will confirm the amount and how it will be processed. Any applicable statutory rights continue to apply."],
    ],
    contact: "Ask about a payment or refund",
  },
  accessibility: {
    title: "Accessibility",
    intro: "Dofida aims to make it possible to explore the site, prepare a project brief and use the portal with different devices and input methods.",
    sections: [
      ["Keyboard navigation", "Use Tab to move through links and controls, and use the Skip to content link to reach the page’s main content. You can open navigation dropdowns with the keyboard and close them with Escape."],
      ["Motion and image comparisons", "The site respects reduced-motion preferences for key transitions. You can use the keyboard or the labeled view buttons to adjust the homepage’s before-and-after image comparison."],
      ["Project review and feedback", "In the portal, you can type general feedback without placing a mark on the artwork. If a project file or preview is difficult to use, contact the studio to discuss an alternative."],
      ["Report a barrier", "Tell us which page or task is affected and what happened. If useful, include your browser, device or assistive technology. We have not completed a formal accessibility conformance audit."],
    ],
    contact: "Report an accessibility issue",
  },
} as const;

export type PolicyPage = keyof typeof policies;

export function isPolicyPage(page: string): page is PolicyPage {
  return Object.hasOwn(policies, page);
}
