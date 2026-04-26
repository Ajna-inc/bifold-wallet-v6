/**
 * Mock workflow status responses for workflow screen tests.
 */

export const activeWorkflowStatus = {
  instance_id: 'wf-test-1',
  template_id: 'employee-onboarding',
  state: 'emergency_contact',
  section: 'Step 3',
  status: 'awaiting_input',
  context: {
    profile: { name: 'Test User', email: 'test@example.com' },
  },
  ui: [
    { type: 'text', text: 'Please provide your emergency contact details.' },
    {
      type: 'submit-button',
      label: 'Continue',
      event: 'submit_emergency_contact',
      input_schema: {
        type: 'object',
        properties: {
          fullName: { type: 'string', title: 'Full name' },
          relationship: { type: 'string', title: 'Relationship', enum: ['Spouse', 'Parent', 'Sibling', 'Friend', 'Other'] },
          phone: { type: 'string', title: 'Phone', format: 'phone' },
        },
        required: ['fullName', 'phone'],
      },
    },
  ],
  actions: [
    { key: 'submit', event: 'submit_emergency_contact', label: 'Continue' },
    { key: 'back', event: 'go_back', label: 'Back' },
  ],
}

export const completedWorkflowStatus = {
  instance_id: 'wf-test-2',
  template_id: 'alumni-membership',
  state: 'done',
  section: 'Complete',
  status: 'completed',
  context: {
    applicant: { name: 'Test User' },
    payment: { amount: 500, status: 'paid' },
  },
  ui: [],
  actions: [],
}
