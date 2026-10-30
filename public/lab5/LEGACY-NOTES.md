# Lab 05 – Legacy Notes

## jQuery calls and their native equivalents

| jQuery call                   | Native JavaScript                                         |
| ----------------------------- | --------------------------------------------------------- |
| `$(document).ready(fn)`       | `<script type="module">`, or `DOMContentLoaded`           |
| `$("#name").val()`            | `document.querySelector("#name").value`                   |
| `.after(html)`                | `createElement()`, then `element.after(newElement)`       |
| `$(".error").remove()`        | `querySelectorAll(".error").forEach((el) => el.remove())` |
| `.text(…).hide().fadeIn(400)` | `.textContent = "…"`, plus a CSS `transition` for a fade  |
| `$form[0].reset()`            | `form.reset()`                                            |

## Legacy smells

1. `var` instead of `const` and `let`: `var` is function-scoped and can be
   reassigned by accident.
2. `$.trim()` instead of the native `string.trim()`. This also ties the script
   to jQuery 3, because jQuery 4 removed `$.trim`.
3. HTML built from strings in `.after('<span …>')` instead of `createElement()`
   and `textContent`, which cannot inject markup by mistake.
4. `email.indexOf("@") === -1` instead of the clearer `!email.includes("@")`.
