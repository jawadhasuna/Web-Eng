# Lab 05 – Notes

## Task 6: first `npm run typecheck`

After moving the scripts to `src/lab5/` as `.ts` the compiler reported
**21 errors in 4 files**. Two of them:

1. `src/lab5/main.ts:16:3 - error TS18047: 'status' is possibly 'null'.`
   `querySelector` returns `null` when nothing matches, so using the result
   straight away could crash. `getRequired` fixes this by throwing a clear error.
2. `src/lab5/utils.ts:1:23 - error TS7006: Parameter 'ms' implicitly has an 'any' type.`
   With `strict` on, every parameter needs a type. `ms: number` fixes this.
