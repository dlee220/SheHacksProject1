/**
 * Realistic sample emails for detection tests. All invented: sender patterns and subject
 * styles are modelled on common real-world emails, but no real person's email is copied.
 * The test mailbox is jane@gmail.com, first name "Jane".
 *
 * Add a case whenever a real scan gets something wrong (describe it; don't paste real email).
 */
import type { MessageMeta, PiiType } from "../../lib/detect";

export interface Case {
  name: string;
  msgs: Omit<MessageMeta, "id">[];
  /** null = should not appear as a company at all. */
  expect: {
    domain: string | null;
    status?: "confirmed" | "potential";
    companyName?: string;
    pii?: PiiType[];      // must include
    noPii?: PiiType[];    // must not include
  };
}

const d = "2025-06-01T09:00:00Z";

export const CASES: Case[] = [
  // ── Found in the first real scan ──────────────────────────────────────────
  { name: "Instagram code email is an account",
    msgs: [{ from: "Instagram <security@mail.instagram.com>", subject: "123456 is your Instagram code", snippet: "Hi, Someone tried to sign up for an Instagram account with jane@gmail.com", date: d }],
    expect: { domain: "instagram.com", status: "confirmed", companyName: "Instagram" } },
  { name: "Our own Supabase magic link is ignored",
    msgs: [{ from: "Supabase Auth <noreply@mail.app.supabase.io>", subject: "Your Magic Link", snippet: "Follow this link to login", date: d }],
    expect: { domain: null } },
  { name: "Google welcome to a new Gmail is ignored (mailbox provider)",
    msgs: [{ from: "Google Community Team <googlecommunityteam-noreply@google.com>", subject: "Jane, finish setting up your new Google Account", listUnsubscribe: true, date: d }],
    expect: { domain: null } },
  { name: "Google security alert is ignored (mailbox provider)",
    msgs: [{ from: "Google <no-reply@accounts.google.com>", subject: "Security alert", snippet: "A new sign-in on Windows", date: d }],
    expect: { domain: null } },
  { name: "Pinterest confirm email",
    msgs: [{ from: "Pinterest <confirm@account.pinterest.com>", subject: "Please confirm your email", date: d }],
    expect: { domain: "pinterest.com", status: "confirmed", companyName: "Pinterest" } },

  // ── Sign-up and verification ──────────────────────────────────────────────
  { name: "Netflix welcome greets by name",
    msgs: [{ from: "Netflix <info@account.netflix.com>", subject: "Welcome to Netflix, Jane!", snippet: "Hi Jane, you're all set", date: d }],
    expect: { domain: "netflix.com", status: "confirmed", pii: ["name"] } },
  { name: "Spotify confirm account",
    msgs: [{ from: "Spotify <no-reply@spotify.com>", subject: "Confirm your account", date: d }],
    expect: { domain: "spotify.com", status: "confirmed" } },
  { name: "Duolingo welcome",
    msgs: [{ from: "Duolingo <hello@duolingo.com>", subject: "Welcome to Duolingo! Here's how to get started", listUnsubscribe: true, date: d }],
    expect: { domain: "duolingo.com", status: "confirmed" } },
  { name: "Discord verify email address",
    msgs: [{ from: "Discord <noreply@discord.com>", subject: "Verify Email Address for Discord", date: d }],
    expect: { domain: "discord.com", status: "confirmed" } },
  { name: "Reddit via redditmail.com, brand word in subject",
    msgs: [{ from: "Reddit <noreply@redditmail.com>", subject: "Verify your Reddit email address", date: d }],
    expect: { domain: "reddit.com", status: "confirmed", companyName: "Reddit" } },
  { name: "Microsoft security code",
    msgs: [{ from: "Microsoft account team <account-security-noreply@accountprotection.microsoft.com>", subject: "Microsoft account security code", date: d }],
    expect: { domain: "microsoft.com", status: "confirmed" } },
  { name: "Magic sign-in link from a real app",
    msgs: [{ from: "Notion Team <notify@mail.notion.so>", subject: "Your Notion sign-in link", date: d }],
    expect: { domain: "notion.so", status: "confirmed" } },
  { name: "Finish setting up account",
    msgs: [{ from: "Airtasker <noreply@airtasker.com>", subject: "Finish setting up your Airtasker profile", date: d }],
    expect: { domain: "airtasker.com", status: "confirmed" } },

  // ── Passwords and security ───────────────────────────────────────────────
  { name: "Password reset with brand word",
    msgs: [{ from: "Airbnb <automated@airbnb.com>", subject: "Reset your Airbnb password", date: d }],
    expect: { domain: "airbnb.com", status: "confirmed" } },
  { name: "Bank new device login",
    msgs: [{ from: "CommBank <NetBankNotification@cba.com.au>", subject: "New device login to NetBank", date: d }],
    expect: { domain: "cba.com.au", status: "confirmed" } },
  { name: "Linktree code to mobile means phone",
    msgs: [{ from: "Linktree <security@linktr.ee>", subject: "New sign-in from Chrome on Mac", snippet: "We sent a code to your mobile ending in 42", date: d }],
    expect: { domain: "linktr.ee", status: "confirmed", companyName: "Linktree", pii: ["phone"] } },

  // ── Orders, shipping, receipts ───────────────────────────────────────────
  { name: "Kmart dispatched means address",
    msgs: [{ from: "Kmart <noreply@kmart.com.au>", subject: "Your order has been dispatched", date: d }],
    expect: { domain: "kmart.com.au", status: "confirmed", pii: ["address"] } },
  { name: "Kmart newsletter subdomain merges with Kmart",
    msgs: [
      { from: "Kmart <kmart@e.kmart.com.au>", subject: "Up to 50% off homewares", listUnsubscribe: true, date: d },
      { from: "Kmart <noreply@kmart.com.au>", subject: "Thanks for your order", date: d },
    ],
    expect: { domain: "kmart.com.au", status: "confirmed", companyName: "Kmart" } },
  { name: "Amazon AU order dispatched",
    msgs: [{ from: "Amazon.com.au <shipment-tracking@amazon.com.au>", subject: "Your Amazon.com.au order #249-1234567 has been dispatched", date: d }],
    expect: { domain: "amazon.com.au", status: "confirmed", pii: ["address"] } },
  { name: "ASOS thanks for your order",
    msgs: [{ from: "ASOS <orders@asos.com>", subject: "Thanks for your order!", date: d }],
    expect: { domain: "asos.com", status: "confirmed", companyName: "ASOS" } },
  { name: "Uber Eats receipt",
    msgs: [{ from: "Uber Receipts <noreply@uber.com>", subject: "Your Tuesday evening order with Uber Eats", snippet: "Total A$23.40. Thanks for ordering, Jane", date: d }],
    expect: { domain: "uber.com", status: "confirmed", pii: ["name"] } },
  { name: "DoorDash on its way means address",
    msgs: [{ from: "DoorDash <no-reply@doordash.com>", subject: "Your order from Grill'd is on its way", date: d }],
    expect: { domain: "doordash.com", status: "confirmed", pii: ["address"] } },
  { name: "Shopify store via shopifyemail, attributed by Reply-To",
    msgs: [{ from: "Frank Green <store+12345@t.shopifyemail.com>", replyTo: "hello@frankgreen.com.au", subject: "Order #1234 confirmed", date: d }],
    expect: { domain: "frankgreen.com.au", status: "confirmed", companyName: "Frank Green" } },
  { name: "Apple receipt",
    msgs: [{ from: "Apple <no_reply@email.apple.com>", subject: "Your receipt from Apple.", date: d }],
    expect: { domain: "apple.com", status: "confirmed" } },
  { name: "Afterpay payment shows card",
    msgs: [{ from: "Afterpay <noreply@afterpay.com>", subject: "Payment confirmation", snippet: "Paid with Visa ending in 1234", date: d }],
    expect: { domain: "afterpay.com", status: "confirmed", pii: ["payment"] } },
  { name: "Telstra bill",
    msgs: [{ from: "Telstra <noreply@online.telstra.com>", subject: "Your Telstra bill is ready", date: d }],
    expect: { domain: "telstra.com", status: "confirmed", companyName: "Telstra" } },
  { name: "Qantas statement",
    msgs: [{ from: "Qantas Frequent Flyer <qantasff@e.qantas.com>", subject: "Your Frequent Flyer statement is ready", date: d }],
    expect: { domain: "qantas.com", status: "confirmed" } },
  { name: "Booking confirmed",
    msgs: [{ from: "Booking.com <noreply@booking.com>", subject: "Your booking is confirmed at Hotel Sydney", date: d }],
    expect: { domain: "booking.com", status: "confirmed" } },
  { name: "SIM on its way means address",
    msgs: [{ from: "Optus <noreply@optus.com.au>", subject: "Your SIM is on its way", date: d }],
    expect: { domain: "optus.com.au", status: "confirmed", pii: ["address"] } },
  { name: "Click and collect ready",
    msgs: [{ from: "JB Hi-Fi <orders@jbhifi.com.au>", subject: "Your order is ready for pick up", date: d }],
    expect: { domain: "jbhifi.com.au", status: "confirmed" } },

  // ── Personal info signals ────────────────────────────────────────────────
  { name: "Sephora birthday means DOB",
    msgs: [{ from: "Sephora <beauty@sephora.com.au>", subject: "Happy birthday, Jane! A gift for you", listUnsubscribe: true, date: d }],
    expect: { domain: "sephora.com.au", status: "confirmed", pii: ["dob", "name"] } },
  { name: "Store's own birthday sale is NOT your DOB",
    msgs: [{ from: "Myer <myer@e.myer.com.au>", subject: "It's our birthday! 20% off everything", listUnsubscribe: true, date: d }],
    expect: { domain: "myer.com.au", status: "potential", noPii: ["dob"] } },
  { name: "Age verification means DOB",
    msgs: [{ from: "Dan Murphy's <noreply@danmurphys.com.au>", subject: "Verify your age to complete your account", snippet: "Enter your date of birth", date: d }],
    expect: { domain: "danmurphys.com.au", status: "confirmed", pii: ["dob"] } },

  // ── Marketing only: potential ────────────────────────────────────────────
  { name: "Newsletter only is potential",
    msgs: [{ from: "THE ICONIC <news@theiconic.com.au>", subject: "New in: the summer edit", listUnsubscribe: true, date: d }],
    expect: { domain: "theiconic.com.au", status: "potential", companyName: "THE ICONIC" } },
  { name: "'Summer is on its way' is not shipping",
    msgs: [{ from: "THE ICONIC <news@theiconic.com.au>", subject: "Summer is on its way: shop swimwear", listUnsubscribe: true, date: d }],
    expect: { domain: "theiconic.com.au", status: "potential", noPii: ["address"] } },
  { name: "Newsletter welcome is a subscription, not an account",
    msgs: [{ from: "Broadsheet <hello@broadsheet.com.au>", subject: "Welcome to the Broadsheet newsletter", listUnsubscribe: true, date: d }],
    expect: { domain: "broadsheet.com.au", status: "potential" } },
  { name: "Abandoned cart is not a receipt",
    msgs: [{ from: "Glue Store <hello@gluestore.com.au>", subject: "Still thinking it over? Complete your order", listUnsubscribe: true, date: d }],
    expect: { domain: "gluestore.com.au", status: "potential" } },
  { name: "Weekly digest is potential",
    msgs: [{ from: "Medium Daily Digest <noreply@medium.com>", subject: "Stories picked for you", listUnsubscribe: true, date: d }],
    expect: { domain: "medium.com", status: "potential" } },
  { name: "Mailchimp newsletter attributed by Reply-To",
    msgs: [{ from: "The Daily Grind <thedailygrind@mail123.mcsv.net>", replyTo: "editor@dailygrind.com.au", subject: "This week in coffee", listUnsubscribe: true, date: d }],
    expect: { domain: "dailygrind.com.au", status: "potential" } },

  // ── Policy updates prove an account ──────────────────────────────────────
  { name: "Privacy policy update",
    msgs: [{ from: "Spotify <no-reply@spotify.com>", subject: "We're updating our Privacy Policy", date: d }],
    expect: { domain: "spotify.com", status: "confirmed" } },
  { name: "Terms update",
    msgs: [{ from: "Canva <hello@canva.com>", subject: "Changes to our Terms of Use", date: d }],
    expect: { domain: "canva.com", status: "confirmed" } },

  // ── Senders that are not companies ───────────────────────────────────────
  { name: "Friend on Outlook ignored",
    msgs: [{ from: "Sam Lee <sam.lee@outlook.com>", subject: "Dinner Saturday?", date: d }],
    expect: { domain: null } },
  { name: "Mailing service with no Reply-To ignored",
    msgs: [{ from: "Updates <bounce@em123.sendgrid.net>", subject: "Your weekly update", listUnsubscribe: true, date: d }],
    expect: { domain: null } },
  { name: "Auth0 relay ignored",
    msgs: [{ from: "no-reply@auth0user.net", subject: "Verify your email", date: d }],
    expect: { domain: null } },
  { name: "Firebase relay ignored",
    msgs: [{ from: "noreply@project-123.firebaseapp.com", subject: "Verify your email for project-123", date: d }],
    expect: { domain: null } },

  // ── Company names ────────────────────────────────────────────────────────
  { name: "'Sarah from X' becomes X",
    msgs: [{ from: "Sarah from Koala <sarah@koala.com>", subject: "Welcome to Koala", date: d }],
    expect: { domain: "koala.com", companyName: "Koala" } },
  { name: "'The X Team' becomes X",
    msgs: [{ from: "The Bellroy Team <hello@bellroy.com>", subject: "Your order has shipped", date: d }],
    expect: { domain: "bellroy.com", companyName: "Bellroy" } },
  { name: "Government account name",
    msgs: [{ from: "myGov <noreply@my.gov.au>", subject: "Your myGov sign-in code", date: d }],
    expect: { domain: "my.gov.au", status: "confirmed", companyName: "myGov" } },
];
