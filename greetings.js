// Clicking ELITE in the footer opens a block with random names from the greetings
// in SVatG's releases, lets a highlight jump between them while others take the
// place of some, and then opens the website of the one it settles on. Clicking a
// name opens its website instead.

const highlightDuration = 3000;
const firstStepDuration = 50;
const stepSlowdown = 1.1;
const shareReplacedPerStep = 0.05;
const fadeDuration = 300;
const swipeDuration = 200;
const pauseBeforeLeaving = 700;

let greetingsTimer;

document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("elite").addEventListener("click", toggleGreetings);
    document.getElementById("greetings").addEventListener("click", stopAtClickedName);
    document.getElementById("greetings").addEventListener("auxclick", stopAtClickedName);
});

// Browsers can bring the page back as it was left, with the block still open.
window.addEventListener("pageshow", function (event) {
    if (event.persisted) closeGreetings();
});

function toggleGreetings(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    if (!document.getElementById("greetings").hidden) return closeGreetings();

    moveHighlight(showRandomNames(), stepDurations());
}

function closeGreetings() {
    clearTimeout(greetingsTimer);
    document.getElementById("greetings").hidden = true;
}

// Leaves opening the website to the browser, because the names are links.
function stopAtClickedName(event) {
    const box = event.target.closest(".name[href]");
    if (!box) return;

    clearTimeout(greetingsTimer);
    highlight(box);
}

function highlight(box) {
    const current = document.querySelector("#greetings .highlighted");
    if (current) current.classList.remove("highlighted");
    box.classList.add("highlighted");
    swipeIn(box);
}

// Lets the highlight swipe in like a glint on tilting glasses. A CSS animation would
// end when the highlight moves on, which early in the run is before the swipe is through.
function swipeIn(box) {
    box.animate(
        { clipPath: [glintUpTo("-0.8em"), glintUpTo("100% + 1em")] },
        { duration: swipeDuration, pseudoElement: "::after" }
    );
}

// Shows the highlight left of a slanted edge, plus a thin streak ahead of that edge.
function glintUpTo(edge) {
    const top = offset => `calc(${edge} + ${offset}em) 0`;
    const bottom = offset => `calc(${edge} + ${offset - 1}em) 100%`;
    return `polygon(0 0, ${top(0)}, ${bottom(0)}, ${bottom(0.4)}, ${top(0.4)}, ${top(0.8)}, ${bottom(0.8)}, 0 100%)`;
}

function showRandomNames() {
    const block = document.getElementById("greetings");
    block.replaceChildren();
    block.hidden = false;

    const maxHeight = block.parentNode.getBoundingClientRect().top - 20;
    block.style.maxHeight = Math.max(200, Math.min(maxHeight, window.innerHeight * 0.5)) + "px";

    for (const entity of weightedShuffle(greetedEntities)) {
        const box = document.createElement("a");
        box.className = "name";
        block.insertBefore(box, randomItem([...block.children, null]));
        setEntity(box, entity, addLabel(box, entity));
        if (block.scrollHeight <= block.clientHeight) continue;

        box.remove();
        break;
    }

    const boxes = [...block.children];
    fixRows(block, boxes);
    return boxes;
}

// Sorts by random keys that tend to be higher for greater weights, which gives the
// same odds as drawing the entities one by one (Efraimidis and Spirakis, 2006).
function weightedShuffle(entities) {
    return entities
        .map(entity => ({ entity, key: Math.random() ** (1 / entity[1]) }))
        .sort((a, b) => b.key - a.key)
        .map(({ entity }) => entity);
}

function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
}

function addLabel(box, entity) {
    const label = document.createElement("span");
    label.textContent = entity[0];
    label.style.setProperty("--color", colorOf(entity));
    box.append(label);
    return label;
}

// Steps around the color wheel by the golden angle, which keeps the hues of any
// number of entities well spread.
function colorOf(entity) {
    return `hsl(${greetedEntities.indexOf(entity) * 137.508 % 360}, 75%, 70%)`;
}

function setEntity(box, entity, label) {
    box.entity = entity;
    if (entity[2]) box.href = entity[2];
    else box.removeAttribute("href");
    box.style.width = label.offsetWidth + "px";
}

// Puts each row into an element of its own, so that the names stay in their rows
// while their widths change.
function fixRows(block, boxes) {
    const tops = boxes.map(box => box.offsetTop);
    for (const top of new Set(tops)) {
        const row = document.createElement("div");
        row.append(...boxes.filter((box, index) => tops[index] === top));
        block.append(row);
    }
}

function stepDurations() {
    const durations = [];
    let total = 0;
    for (let step = firstStepDuration; total < highlightDuration; step *= stepSlowdown) {
        durations.push(step);
        total += step;
    }
    return durations.map(duration => duration * highlightDuration / total);
}

function moveHighlight(boxes, durations) {
    const settling = !durations.length;
    const current = boxes.find(box => box.classList.contains("highlighted"));
    const next = randomItem(boxes.filter(box => box !== current && (!settling || box.href)));
    if (!next) return closeGreetings();

    highlight(next);
    if (settling) {
        greetingsTimer = setTimeout(() => { window.location.href = next.href; }, pauseBeforeLeaving);
        return;
    }

    replaceSomeNames(boxes, next);
    greetingsTimer = setTimeout(moveHighlight, durations[0], boxes, durations.slice(1));
}

function replaceSomeNames(boxes, highlightedBox) {
    for (let count = Math.ceil(boxes.length * shareReplacedPerStep); count > 0; count--) {
        const box = randomItem(boxes.filter(box => box !== highlightedBox && !isAnimated(box) && !isInHoveredRow(box)));
        if (box) replaceName(box, boxes);
    }
}

function isAnimated(box) {
    return box.getAnimations({ subtree: true }).length > 0;
}

// Names in the row under the mouse stay, so that none of them moves away from a click.
function isInHoveredRow(box) {
    return box.parentNode.matches(":hover");
}

function replaceName(box, boxes) {
    const shownEntities = boxes.map(box => box.entity);
    const hiddenEntities = greetedEntities.filter(entity => !shownEntities.includes(entity));
    const maxWidth = widthAvailableTo(box);
    const oldLabel = box.firstElementChild;

    for (const entity of weightedShuffle(hiddenEntities)) {
        const label = addLabel(box, entity);
        if (label.offsetWidth > maxWidth) {
            label.remove();
            continue;
        }

        setEntity(box, entity, label);
        label.animate({ opacity: [0, 1] }, fadeDuration);
        oldLabel.animate({ opacity: [1, 0] }, { duration: fadeDuration, fill: "forwards" }).onfinish = () => oldLabel.remove();
        return;
    }
}

// Counts the other names in the row with the widths they are growing or shrinking to,
// because the widths on screen are still changing.
function widthAvailableTo(box) {
    const row = box.parentNode;
    const gaps = parseFloat(getComputedStyle(row).columnGap) * (row.children.length - 1);
    return [...row.children]
        .filter(other => other !== box)
        .reduce((width, other) => width - parseFloat(other.style.width), row.clientWidth - gaps);
}
