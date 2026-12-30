# Interactive operating model guide

### [Open the guide online](https://debashish-patra.github.io/operating-model/)

It opens in any browser, on a computer or a phone. There is nothing to download or install.

A click-through reference for designing an operating model. It covers six blocks and 40 decisions. Each decision shows its options, when to choose each one and how to decide.

## What it does

- **Model map:** click a block, then a decision, then an option.
- **Place an activity:** four questions show whether work belongs in the holding, business, center of expertise or shared services.
- **Project phases:** seven phases, each with a question to pass.
- **My decisions:** record choices and reasons, see warnings when choices clash, and copy everything as a table.

Choices are saved in your browser only. They are not sent anywhere or stored in this repository.

## Files

| File | What it holds |
| --- | --- |
| `data.js` | All the content: blocks, decisions, options, advice, warnings and phases |
| `app.js` | How the page behaves |
| `index.html` | Page structure and styling |

To change wording, edit `data.js`. Its comments explain each field. Keep the `id` of a decision and the names of its options stable, because saved choices and the warnings in `CHECKS` refer to them.

## About the content

The options come from a set of finance operating model slides. "In slide example" marks one client's choices, not a recommendation. Definitions and selection advice are general guidance added to the slides. The slides do not define "zero tier", the budget sizing quartiles, or thick and thin core, so confirm those before using them with a client.

## Use it offline

Download the repository and open `index.html` in a browser.
