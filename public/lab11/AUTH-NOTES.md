# Lab 10 – Authentication Notes

## Task 5: session or JWT?

| Question                                  | Session                                                 | JWT                                                                         |
| ----------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------- |
| Where are the user details kept?          | In the database. The cookie holds only a random ticket. | Inside the token itself, in the payload.                                    |
| Is the database checked on every request? | Yes, the ticket is looked up in the `sessions` table.   | No, the server only checks the signature and the expiry time.               |
| Can the server log a user out at once?    | Yes, it deletes the row and the ticket stops working.   | No, the token works until it expires, unless the server keeps a block list. |
| What can someone read from the ticket?    | Nothing, it is only random characters.                  | Everything in the payload (id, role, expiry). It is signed, not encrypted.  |

`npx tsx scripts/jwt.mts` accepted the original token. The token with the role
changed to admin was rejected (bad signature), and the old token was rejected
(expired).

## Task 6: "Sign in with Google" and passkeys

- **(a) Does our app see your Google password?** No, you type it only on
  Google's own page, and our app gets back a code and tokens, never the password.
- **(b) What is the ID token for?** It is a signed token from Google that tells
  our app who the user is (for example their Google id, name and email).
- **(c) What does `state` protect against?** It protects against login CSRF: the
  app checks that the answer from Google belongs to a login that this same
  browser started.
- **(d) Why is a passkey hard to steal with a fake website?** The secret key never
  leaves the device, and the browser uses it only on the real website address, so
  a fake site gets nothing it can use.
