import { describe, expect, it } from 'vitest';
import { applyRedirect } from '../src/lib/email/mailer.js';

const email = {
  to: 'made-up-renter@example.com',
  subject: 'Your request was sent',
  html: '<p>Hi</p>',
  text: 'Hi',
  replyTo: 'owner@example.com',
};

describe('email safety switch (EMAIL_REDIRECT_TO)', () => {
  it('sends everything to the one test inbox, saying who it was for', () => {
    expect(applyRedirect(email, 'me+dev@gmail.com')).toEqual({
      ...email,
      to: 'me+dev@gmail.com',
      subject: '[for made-up-renter@example.com] Your request was sent',
    });
  });

  it('leaves emails alone when the switch is off', () => {
    // '' rather than undefined: undefined falls back to your local EMAIL_REDIRECT_TO setting.
    expect(applyRedirect(email, '')).toBe(email);
  });
});
