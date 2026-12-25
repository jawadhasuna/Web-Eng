# Lab 11 – Security Notes

- **(a) What is the difference between authentication and authorisation?**
  Authentication checks who you are (logging in). Authorisation checks what you
  are allowed to see or do after that, for example only your own booking.
- **(b) Why must the role be checked inside the action as well as the page?**
  A server action can be called by sending a request directly, without ever
  opening the page. If only the page checked the role, a student could still
  delete bookings.
- **(c) Why is `{item.message}` safe but `dangerouslySetInnerHTML` not?**
  React escapes `{item.message}`, so `<` becomes `&lt;` and the browser shows it
  as text. `dangerouslySetInnerHTML` puts the text in the page as real HTML, so
  a tag with `onerror` can run the attacker's JavaScript.
- **(d) If Trusted Types were enforced and not report-only, what would happen to
  the `innerHTML` line?** The browser would block it and throw a `TypeError`,
  because a plain string is not a `TrustedHTML` value, so the preview would not
  change.
