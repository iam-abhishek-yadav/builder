---
title: Frontend Developer Roadmap
slug: frontend-developer
summary: Become a frontend engineer step by step: semantic HTML, modern CSS, JavaScript in depth, TypeScript, React and Next.js, performance and Core Web Vitals, accessibility, testing, and preparing for machine coding and frontend system design rounds.
featured: true
---

## How the browser works
Frontend engineering is programming the browser. Knowing what it does with your HTML, CSS and JavaScript explains most performance and rendering bugs.

- From URL to pixels :: DNS, the request, parsing HTML, building the DOM and CSSOM, layout, paint
  - [web.dev: how browsers work](https://web.dev/articles/howbrowserswork)
- The rendering pipeline :: Style, layout, paint, composite, and what triggers each
  - Changing transform or opacity only needs compositing; changing width triggers layout for the whole subtree.
- JavaScript runs on one thread :: The event loop, tasks, microtasks and rendering
  - Step through how promises, setTimeout and requestAnimationFrame are scheduled.
  - [Interactive JavaScript event loop explainer](/learn/how-it-works/javascript-event-loop)
- DevTools fluency :: Elements, Console, Network, Performance and Application panels
  - [Chrome DevTools documentation](https://developer.chrome.com/docs/devtools)

## HTML that means something
Semantic HTML gives you accessibility, SEO and keyboard support for free. It is also the first thing reviewers notice in a machine coding round.

- Semantic elements :: header, nav, main, article, section, button, and when to use each
  - A button that navigates should be a link; a div with a click handler should be a button.
  - [MDN: HTML elements reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements)
- Forms :: Labels, input types, validation attributes, form submission
  - [MDN: web forms](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms)
- Document structure and metadata :: Headings in order, title, meta description, Open Graph tags
- Images and media :: alt text, responsive images with srcset and sizes, lazy loading

## CSS from fundamentals to modern layout
CSS feels random until you understand the cascade and the layout models. After that, most layouts take minutes.

- The cascade, specificity and inheritance :: Why a rule wins or loses
  - [MDN: cascade, specificity and inheritance](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Handling_conflicts)
- The box model and positioning :: margin, padding, border, box-sizing, position, z-index and stacking contexts
- Flexbox :: One-dimensional layout for rows and columns
  - [CSS-Tricks: a complete guide to flexbox](https://css-tricks.com/snippets/css/a-guide-to-flexbox/)
- Grid :: Two-dimensional page and component layout
  - [CSS-Tricks: a complete guide to CSS grid](https://css-tricks.com/snippets/css/complete-guide-grid/)
- Responsive design :: Mobile first, media queries, fluid sizing with clamp()
- Modern CSS :: Custom properties, container queries, :has(), nesting, logical properties
  - Container queries let a component adapt to its own width, not the screen's.
- Utility CSS :: Tailwind CSS, now the default in many React codebases
  - [Tailwind CSS documentation](https://tailwindcss.com/docs)
- (alt) CSS Modules :: Scoped CSS files without a utility framework
- (optional) Animations and transitions :: Transitions, keyframes, and respecting prefers-reduced-motion

## JavaScript in depth
This is where frontend interviews spend most of their time. Learn the language itself, not just the parts React exposes.

- Values, types and coercion :: Primitives versus objects, == versus ===, truthiness
  - [javascript.info: the modern JavaScript tutorial](https://javascript.info/)
- Scope, closures and hoisting :: Why closures power debounce, memoization and React hooks
- this, prototypes and classes :: How method calls bind this, and the prototype chain under class syntax
- Asynchronous JavaScript :: Callbacks, promises, async/await, error handling
  - Be able to predict the output order of mixed setTimeout, promise and async code. Interviewers love this question.
  - [Practise predicting output with the event loop explainer](/learn/how-it-works/javascript-event-loop)
- Modules :: ES modules, imports and exports, dynamic import()
- The DOM and events :: Selecting, creating and updating elements, bubbling, capturing, delegation
- Fetch and working with APIs :: Requests, JSON, AbortController, handling errors and loading states
- Array and object methods :: map, filter, reduce, spread, destructuring, immutability
- (optional) Browser storage :: localStorage, sessionStorage, IndexedDB, cookies

## TypeScript
Most frontend job postings now expect TypeScript. It catches bugs before users do and makes large codebases manageable.

- Types for everyday code :: Primitives, arrays, objects, unions, optional properties
  - [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- Narrowing and discriminated unions :: Model UI states like loading, success and error safely
- Generics :: Reusable functions and components that keep their types
- Typing React :: Props, events, refs and hooks
  - [React TypeScript cheatsheet](https://react-typescript-cheatsheet.netlify.app/)
- (optional) Utility and conditional types :: Pick, Omit, Partial, Record, and building your own

## Tooling
Know enough about your tools to set up a project, fix a broken build and keep a codebase consistent.

- Package managers :: npm, pnpm or yarn, lockfiles, semantic versioning
- Build tools :: Vite for apps and libraries; understand what a bundler does
  - Vite has caught up with webpack in usage in the State of JavaScript survey and is the default for new projects.
  - [Vite guide](https://vite.dev/guide/)
- Linting and formatting :: ESLint and Prettier (or Biome) on every save and in CI
- Git and code review :: Small pull requests, readable diffs, reviewing others' code

## React
React is the most used frontend library and what most Indian frontend roles ask for. Learn its mental model, not just its API.

- Components, props and JSX :: Composition over inheritance
  - [React: learn](https://react.dev/learn)
- State and rendering :: useState, why state updates re-render, keys in lists
  - Store the minimum state and derive the rest. Duplicated state is the most common React bug in machine coding rounds.
- Effects, and when not to use them :: Synchronising with external systems, cleanup functions
  - Forgetting effect cleanup (subscriptions, timers, stale fetches) is a classic interview follow-up.
  - [React: you might not need an effect](https://react.dev/learn/you-might-not-need-an-effect)
- Hooks :: useRef, useMemo, useCallback, useReducer, custom hooks
- Forms :: Controlled inputs, validation, and form libraries
  - [React Hook Form](https://react-hook-form.com/)
- Sharing state :: Lifting state up, context, and when to reach for a store
  - [Zustand](https://zustand.docs.pmnd.rs/)
- Server data :: Caching, refetching and mutations with a data-fetching library
  - [TanStack Query](https://tanstack.com/query/latest)
- Routing :: Client-side routes, nested layouts, URL state
  - [React Router](https://reactrouter.com/)
- (alt) Vue :: A popular alternative with a gentler learning curve
  - [Vue guide](https://vuejs.org/guide/introduction.html)
- (alt) Angular :: Common in Indian enterprise and service companies
  - [Angular documentation](https://angular.dev/overview)

## A meta-framework: Next.js
Production React apps usually run on a meta-framework that handles routing, data loading, rendering on the server and deployment.

- Rendering strategies :: Client rendering, server rendering, static generation, streaming
  - [web.dev: rendering on the web](https://web.dev/articles/rendering-on-the-web)
- Next.js App Router :: Layouts, server and client components, loading and error states
  - [Next.js documentation](https://nextjs.org/docs)
- Server components and server actions :: Fetch data on the server, mutate without hand-written API routes
  - [React: server components](https://react.dev/reference/rsc/server-components)
- Caching and revalidation :: What is cached, for how long, and how to refresh it
- SEO for web apps :: Metadata, canonical URLs, sitemaps, structured data, share images
- (alt) Astro :: Content-heavy sites that ship little JavaScript
  - [Astro documentation](https://docs.astro.build/)

## Performance
Users and search engines both punish slow pages. Learn to measure, then fix the biggest problem first.

- Core Web Vitals :: LCP (loading), INP (responsiveness) and CLS (visual stability)
  - [web.dev: Web Vitals](https://web.dev/articles/vitals)
- Loading performance :: Code splitting, lazy loading, image optimisation, fonts, preloading
- Runtime performance :: Long tasks, unnecessary re-renders, virtualising long lists
  - A long task blocks the main thread, so clicks feel ignored and INP gets worse. Watch it happen with a blocking loop in the event loop explainer.
  - [Event loop explainer: the "blocking the thread" example](/learn/how-it-works/javascript-event-loop)
- Profiling :: Lighthouse, the Performance panel and the React Profiler
  - [Chrome DevTools: analyse runtime performance](https://developer.chrome.com/docs/devtools/performance)

## Accessibility
Accessible interfaces work for everyone, including keyboard and screen reader users. It is increasingly a legal requirement and a common interview topic.

- Keyboard navigation and focus :: Everything usable without a mouse, visible focus, logical order
- ARIA, used sparingly :: Native elements first, ARIA only to fill gaps
  - [WAI-ARIA authoring practices: patterns](https://www.w3.org/WAI/ARIA/apg/patterns/)
- Colour, contrast and motion :: Readable text, not relying on colour alone, reduced motion
- WCAG 2.2 basics :: The checklist most audits use
  - [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/)
- Test with a screen reader :: VoiceOver, NVDA or TalkBack on your own projects

## Testing
Test behaviour the user sees, not implementation details. A few good end-to-end tests catch more than hundreds of shallow unit tests.

- Unit and component tests :: Vitest with Testing Library
  - [Vitest](https://vitest.dev/)
  - [Testing Library: React](https://testing-library.com/docs/react-testing-library/intro/)
- End-to-end tests :: Drive a real browser through critical flows
  - [Playwright](https://playwright.dev/)
- Mocking network requests :: Test loading, error and empty states reliably
  - [Mock Service Worker](https://mswjs.io/)
- (optional) Visual regression testing :: Catch unintended UI changes with screenshots

## Frontend architecture
Senior frontend roles are about structuring large apps so many people can work on them safely.

- Component design :: Composition, controlled versus uncontrolled, headless components
  - [React: thinking in React](https://react.dev/learn/thinking-in-react)
- Design systems :: Tokens, a component library, documentation
  - [Storybook](https://storybook.js.org/docs)
- State architecture :: Server state, URL state, form state and UI state, each in its right place
- Security for frontend engineers :: XSS, CSRF, Content Security Policy, safe handling of tokens
  - [OWASP XSS prevention cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- Internationalisation :: Translations, dates, numbers and currency (including INR formatting)
- (optional) Micro-frontends and monorepos :: When several teams share one product

## Build, launch and get hired
Frontend hiring is portfolio-driven. Polished, deployed projects with clean code beat certificates every time.

- Build portfolio projects :: Two or three real apps, deployed, with a clear README
  - Ideas: a dashboard with charts and filters, a Kanban board with drag and drop, an e-commerce checkout with forms and validation, an accessible component library.
  - Handle the empty, loading and error states. Reviewers check them first.
- Launch publicly :: Share your work and get real feedback
  - [Launch your project on Launchpad](/launchpad)
- JavaScript coding questions :: Implement debounce, throttle, Promise.all, deep clone, event emitter, array methods
  - [BFE.dev: JavaScript and frontend coding problems](https://bigfrontend.dev/)
- Machine coding rounds :: Build a working UI component in 60 to 90 minutes
  - Common prompts: autocomplete with debounced search, image carousel, modal, tabs, accordion, star rating, infinite scroll, tic-tac-toe, nested comments, file explorer.
  - Graded on working code, component structure, state handling, keyboard support and edge cases. In Indian product companies this is often the first onsite round, and an elimination round.
- Frontend system design :: Design a news feed, chat app or autocomplete from the client side
  - Cover component structure, data model, API contract, caching, pagination, performance, accessibility and offline behaviour.
- DSA basics :: Many companies still include one DSA round for frontend roles
  - [Data Structures & Algorithms roadmap](/roadmaps/data-structures-and-algorithms)
- Apply :: Find frontend roles
  - [Browse frontend jobs](/jobs)
