
"use strict";

// =========================================
// JUST BETWEEN US
// FRONTEND VERSION 7.2
// BACKEND VERSION 7.0
// MINIMAL SEND ICON EDITION
// =========================================


// =========================================
// BACKEND CONFIGURATION
// =========================================

const APP_VERSION = "7.2";

const BACKEND_VERSION = "7.0";

const GOOGLE_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbypZ8cwzHWg9Cci3Qd6qeFehO7kZ8dbD074WekTxDiDYILxq9IMWD3vWdxzsBtpXrL8fg/exec";

const MAX_MESSAGE_LENGTH = 20000;

const REQUEST_TIMEOUT = 30000;

const RECEIPT_TIMEOUT = 10000;

const MAX_RECEIPT_ATTEMPTS = 5;

const RECEIPT_RETRY_DELAY = 1500;


// =========================================
// DOM ELEMENTS
// =========================================

const appContainer =
    document.getElementById("appContainer");

const appHeader =
    document.getElementById("appHeader");

const pages =
    document.querySelectorAll(".page");

const nextButtons =
    document.querySelectorAll(".next-button");

const optionButtons =
    document.querySelectorAll(".option-button");

const dots =
    document.querySelectorAll(".dot");

const backButton =
    document.getElementById("backButton");

const pageCounter =
    document.getElementById("pageCounter");

const progressFill =
    document.getElementById("progressFill");

const progressTrack =
    document.getElementById("progressTrack");

const bottomNavigation =
    document.getElementById("bottomNavigation");

const personalMessage =
    document.getElementById("personalMessage");

const characterCount =
    document.getElementById("characterCount");

const submitAllButton =
    document.getElementById("submitAllButton");

const finalSubmissionStatus =
    document.getElementById("finalSubmissionStatus");

const finalThankYou =
    document.getElementById("finalThankYou");


// =========================================
// COMPLETION SCREEN ELEMENTS
// =========================================

const completionScreen =
    document.getElementById("completionScreen");

const completionHeading =
    document.getElementById("completionHeading");

const completionReceipt =
    document.getElementById("completionReceipt");


// =========================================
// APPLICATION STATE
// =========================================

const TOTAL_PAGES = pages.length;

let currentPage = 1;

let isNavigating = false;

let isSubmitting = false;

let isSubmitted = false;

let isCompleted = false;

let navigationTimer = null;

let pendingPayload = null;

let submissionAttempted = false;

const selectedAnswers = {};

const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);

const originalArrowHTML =
    submitAllButton
        ? submitAllButton.innerHTML
        : "";


// =========================================
// GENERATE SECURE SUBMISSION IDENTIFIERS
// =========================================

function generateSessionId() {

    if (
        window.crypto &&
        typeof window.crypto.randomUUID ===
            "function"
    ) {

        return window.crypto.randomUUID();

    }

    if (
        window.crypto &&
        typeof window.crypto.getRandomValues ===
            "function"
    ) {

        const bytes =
            new Uint8Array(24);

        window.crypto.getRandomValues(bytes);

        return Array.from(bytes)

            .map(function (byte) {

                return byte
                    .toString(16)
                    .padStart(2, "0");

            })

            .join("");

    }

    throw new Error(
        "This browser cannot generate a secure submission identifier."
    );

}

const sessionId =
    generateSessionId();


// =========================================
// QUESTION CONFIGURATION
// =========================================

const questions = {

    phone: {

        page: 3,

        text:
            "Do you have any idea how often I check my phone hoping it's a message from you?"

    },

    miss: {

        page: 5,

        text:
            "Somewhere between being annoyed with me and reading all this, did you miss me even a little?"

    },

    final: {

        page: 8,

        text:
            "What would you like to do next?"

    }

};


// =========================================
// PERSONALIZED RESPONSES
// =========================================

const responses = {

    phone: {

        knew:
            "And here I thought I was being subtle.",

        really:
            "Absolutely. Your name on my screen still makes me smile.",

        better:
            "Fair enough. Although I would much rather hear your voice than just see a notification."

    },

    miss: {

        little:
            "I'll take that. For the record, I've missed you more than a little.",

        more:
            "Now that's something I would have loved to hear in your voice.",

        secret:
            "Fair enough. Some things are better said in person anyway.",

        no:
            "That's fair. You're allowed to feel exactly how you feel."

    },

    final: {

        talk:
            "I'd really like that. This time, I want to listen properly.",

        time:
            "Of course. Take whatever time you need. There's no deadline and no pressure.",

        coffee:
            "Coffee is on me. You choose the place and the time.",

        upset:
            "I understand. An apology doesn't erase what happened. I'll respect how you feel and work on doing better."

    }

};


// =========================================
// DELAY HELPER
// =========================================

function delay(milliseconds) {

    return new Promise(function (resolve) {

        window.setTimeout(
            resolve,
            milliseconds
        );

    });

}


// =========================================
// FORMAT PAGE NUMBERS
// =========================================

function formatNumber(number) {

    return String(number)
        .padStart(2, "0");

}


// =========================================
// UPDATE PROGRESS BAR
// =========================================

function updateProgress() {

    const progress =
        (currentPage / TOTAL_PAGES) * 100;

    if (progressFill) {

        progressFill.style.width =
            `${progress}%`;

    }

    if (pageCounter) {

        pageCounter.textContent =
            `${formatNumber(currentPage)} / ${formatNumber(TOTAL_PAGES)}`;

    }

    if (progressTrack) {

        progressTrack.setAttribute(
            "aria-valuenow",
            String(currentPage)
        );

        progressTrack.setAttribute(
            "aria-valuemax",
            String(TOTAL_PAGES)
        );

    }

    dots.forEach(function (dot, index) {

        dot.classList.toggle(
            "active",
            index === currentPage - 1
        );

    });

    if (backButton) {

        backButton.disabled =
            currentPage === 1 ||
            isSubmitting ||
            isCompleted ||
            submissionAttempted;

    }

}


// =========================================
// SCROLL TO TOP
// =========================================

function scrollToTop(instant = false) {

    window.scrollTo({

        top: 0,

        behavior:
            instant || reducedMotion.matches
                ? "auto"
                : "smooth"

    });

}


// =========================================
// DISPLAY PAGE
// =========================================

function showPage(pageNumber, instant = false) {

    if (
        pageNumber < 1 ||
        pageNumber > TOTAL_PAGES ||
        isSubmitting ||
        isCompleted ||
        submissionAttempted
    ) {

        return;

    }

    if (isNavigating && !instant) {

        return;

    }

    const targetPage =
        document.querySelector(
            `.page[data-page="${pageNumber}"]`
        );

    if (!targetPage) {

        return;

    }

    isNavigating = true;

    window.clearTimeout(navigationTimer);

    pages.forEach(function (page) {

        page.classList.remove("active");

        page.hidden = true;

        page.setAttribute(
            "aria-hidden",
            "true"
        );

    });

    currentPage = pageNumber;

    targetPage.hidden = false;

    targetPage.setAttribute(
        "aria-hidden",
        "false"
    );

    targetPage.classList.add("active");

    updateProgress();

    updateSendButtonAccessibility();

    scrollToTop(instant);

    const heading =
        targetPage.querySelector("h1");

    if (heading) {

        heading.setAttribute(
            "tabindex",
            "-1"
        );

        heading.focus({
            preventScroll: true
        });

    }

    navigationTimer = window.setTimeout(

        function () {

            isNavigating = false;

        },

        instant || reducedMotion.matches
            ? 0
            : 400

    );

}


// =========================================
// NEXT PAGE NAVIGATION
// =========================================

function goToNextPage() {

    if (
        isNavigating ||
        isSubmitting ||
        isCompleted ||
        submissionAttempted
    ) {

        return;

    }

    if (currentPage < TOTAL_PAGES) {

        showPage(currentPage + 1);

    }

}


// =========================================
// PREVIOUS PAGE NAVIGATION
// =========================================

function goToPreviousPage() {

    if (
        isNavigating ||
        isSubmitting ||
        isCompleted ||
        submissionAttempted
    ) {

        return;

    }

    if (currentPage > 1) {

        showPage(currentPage - 1);

    }

}


// =========================================
// DISPLAY PERSONALIZED RESPONSE
// =========================================

function showResponse(question, answer) {

    if (
        !responses[question] ||
        !responses[question][answer]
    ) {

        return;

    }

    const responseBox =
        document.getElementById(
            `${question}Response`
        );

    if (!responseBox) {

        return;

    }

    responseBox.hidden = false;

    responseBox.textContent =
        responses[question][answer];

    responseBox.style.animation = "none";

    void responseBox.offsetWidth;

    responseBox.style.animation = "";

}


// =========================================
// HANDLE ANSWER SELECTION
// =========================================

function handleAnswer(button) {

    if (
        isSubmitting ||
        isSubmitted ||
        isCompleted ||
        pendingPayload
    ) {

        return;

    }

    const question =
        button.dataset.question;

    const answer =
        button.dataset.answer;

    if (
        !question ||
        !answer ||
        !responses[question] ||
        !responses[question][answer]
    ) {

        return;

    }

    const questionButtons =
        document.querySelectorAll(
            `.option-button[data-question="${question}"]`
        );

    const alreadySelected =
        selectedAnswers[question]?.value ===
        answer;

    questionButtons.forEach(function (option) {

        option.classList.remove("selected");

        option.setAttribute(
            "aria-pressed",
            "false"
        );

    });


    // Allow selected answers to be cleared.

    if (alreadySelected) {

        delete selectedAnswers[question];

        const responseBox =
            document.getElementById(
                `${question}Response`
            );

        if (responseBox) {

            responseBox.hidden = true;

            responseBox.textContent = "";

        }

        setStatus("", "");

        updateSendButtonAccessibility();

        return;

    }


    // Store selected answers in browser memory.

    selectedAnswers[question] = {

        value: answer,

        label:
            button.textContent.trim()

    };

    button.classList.add("selected");

    button.setAttribute(
        "aria-pressed",
        "true"
    );

    showResponse(question, answer);

    setStatus("", "");

    updateSendButtonAccessibility();

}


// =========================================
// PERSONAL MESSAGE CHARACTER COUNTER
// =========================================

function updateCharacterCount() {

    if (!personalMessage) {

        return;

    }

    const length =
        personalMessage.value.length;

    if (characterCount) {

        characterCount.textContent =
            `${length.toLocaleString()} / ${MAX_MESSAGE_LENGTH.toLocaleString()}`;

        characterCount.classList.toggle(
            "limit-warning",
            length >= MAX_MESSAGE_LENGTH * 0.95
        );

    }

}


// =========================================
// RESPONSE SHARING DISCLOSURE
//
// Keep the final arrow completely text-free.
// Explain sharing on the personal message
// page instead of adding a pop-up or label
// to the final button.
// =========================================

function initializeSharingDisclosure() {

    const messagePage =
        document.querySelector(
            '.page[data-page="7"]'
        );

    if (!messagePage) {

        return;

    }

    const existingDisclosure =
        document.getElementById(
            "responseSharingDisclosure"
        );

    if (existingDisclosure) {

        return;

    }

    const messageArea =
        messagePage.querySelector(
            ".message-writing-area"
        );

    if (!messageArea) {

        return;

    }

    const disclosure =
        document.createElement("p");

    disclosure.id =
        "responseSharingDisclosure";

    disclosure.className =
        "personal-note";

    disclosure.textContent =
        "Your answers and message are optional. Tapping the final paper-plane icon shares them with me.";

    disclosure.style.fontSize =
        "12px";

    disclosure.style.lineHeight =
        "1.6";

    disclosure.style.marginTop =
        "14px";

    messageArea.insertAdjacentElement(
        "afterend",
        disclosure
    );

}


// =========================================
// REMOVE OLD VISIBLE SEND LABELS
// =========================================

function removeOldSendLabels() {

    const oldLabels =
        document.querySelectorAll(
            "#sendButtonLabel, .send-button-label"
        );

    oldLabels.forEach(function (label) {

        label.remove();

    });

}


// =========================================
// FINAL SEND ICON ACCESSIBILITY
//
// No visible text.
// No hover tooltip.
// Only an accessible description.
// =========================================

function updateSendButtonAccessibility() {

    if (!submitAllButton) {

        return;

    }

    removeOldSendLabels();

    const hasAnswers =
        Object.keys(selectedAnswers).length > 0;

    const hasMessage =
        Boolean(
            personalMessage &&
            personalMessage.value.trim()
        );

    const hasResponses =
        hasAnswers || hasMessage;

    submitAllButton.setAttribute(

        "aria-label",

        hasResponses

            ? "Send my selected answers and personal message to the letter's sender"

            : "Finish without sending responses"

    );

    submitAllButton.removeAttribute("title");

}


// =========================================
// SUBMISSION STATUS
//
// No routine messages.
// Errors are displayed only when necessary.
// =========================================

function setStatus(message, type = "") {

    if (!finalSubmissionStatus) {

        return;

    }

    finalSubmissionStatus.classList.remove(
        "loading",
        "success",
        "error"
    );

    if (type) {

        finalSubmissionStatus.classList.add(type);

    }

    finalSubmissionStatus.textContent =
        message;

    finalSubmissionStatus.hidden =
        !message;

}


// =========================================
// LOCK OR UNLOCK RESPONSE CONTROLS
// =========================================

function setResponseControlsDisabled(disabled) {

    optionButtons.forEach(function (button) {

        button.disabled = disabled;

    });

    if (personalMessage) {

        personalMessage.disabled =
            disabled;

    }

}


// =========================================
// FINAL ARROW LOADING STATE
//
// Preserve the original shining arrow.
// No loading text.
// No replacement spinner.
// Prevent repeated clicks during submission.
// =========================================

function setArrowLoading(loading) {

    if (!submitAllButton) {

        return;

    }

    if (loading) {

        submitAllButton.disabled = true;

        submitAllButton.setAttribute(
            "aria-busy",
            "true"
        );

        submitAllButton.style.cursor =
            "wait";

    } else {

        submitAllButton.removeAttribute(
            "aria-busy"
        );

        submitAllButton.style.cursor = "";

        submitAllButton.innerHTML =
            originalArrowHTML;

        submitAllButton.disabled =
            isSubmitted ||
            isCompleted;

        updateSendButtonAccessibility();

    }

}


// =========================================
// BUILD BACKEND REQUEST URL
// =========================================

function createBackendURL(action, parameters = {}) {

    const url =
        new URL(GOOGLE_SCRIPT_URL);

    url.searchParams.set(
        "action",
        action
    );

    Object.entries(parameters).forEach(

        function ([key, value]) {

            url.searchParams.set(
                key,
                String(value)
            );

        }

    );

    url.searchParams.set(
        "_",
        String(Date.now())
    );

    return url.toString();

}


// =========================================
// JSON GET REQUEST
// =========================================

async function requestBackendJSON(
    url,
    timeoutDuration = RECEIPT_TIMEOUT
) {

    const controller =
        new AbortController();

    const timeout =
        window.setTimeout(

            function () {

                controller.abort();

            },

            timeoutDuration

        );

    try {

        const response = await fetch(

            url,

            {

                method: "GET",

                mode: "cors",

                credentials: "omit",

                cache: "no-store",

                redirect: "follow",

                referrerPolicy: "no-referrer",

                signal:
                    controller.signal

            }

        );

        if (!response.ok) {

            throw new Error(
                "Unable to connect."
            );

        }

        return await response.json();

    } finally {

        window.clearTimeout(timeout);

    }

}


// =========================================
// COLLECT ALL SELECTED RESPONSES
// =========================================

function collectResponses() {

    const entries = [];

    Object.entries(questions).forEach(

        function ([questionKey, details]) {

            const selected =
                selectedAnswers[questionKey];

            if (!selected) {

                return;

            }

            entries.push({

                page:
                    String(details.page),

                question:
                    details.text,

                answer:
                    selected.label,

                message: ""

            });

        }

    );


    // Include personal message only if entered.

    const message =
        personalMessage
            ? personalMessage.value.trim()
            : "";

    if (message.length > MAX_MESSAGE_LENGTH) {

        throw new Error(
            "Your message exceeds the character limit."
        );

    }

    if (message) {

        entries.push({

            page: "7",

            question:
                "Your turn. I'm listening.",

            answer: "",

            message: message

        });

    }


    // Maintain page order.

    entries.sort(function (first, second) {

        return Number(first.page) -
            Number(second.page);

    });

    return entries;

}


// =========================================
// CREATE FINAL SUBMISSION PAYLOAD
//
// Backend remains Version 7.0.
// No invitation token.
// No password.
// No sign-in.
// =========================================

function createSubmissionPayload() {

    const entries =
        collectResponses();

    if (entries.length === 0) {

        return null;

    }

    return {

        version: BACKEND_VERSION,

        type: "finalSubmission",

        consent: true,

        sessionId:
            sessionId,

        submissionId:
            generateSessionId(),

        responses:
            entries

    };

}


// =========================================
// SEND GROUPED RESPONSES TO GOOGLE SHEETS
// =========================================

async function sendToGoogleSheets(payload) {

    if (!navigator.onLine) {

        throw new Error(
            "No internet connection."
        );

    }

    const controller =
        new AbortController();

    const timeout =
        window.setTimeout(

            function () {

                controller.abort();

            },

            REQUEST_TIMEOUT

        );

    try {

        const response = await fetch(

            GOOGLE_SCRIPT_URL,

            {

                method: "POST",

                mode: "no-cors",

                credentials: "omit",

                cache: "no-store",

                redirect: "follow",

                referrerPolicy: "no-referrer",

                headers: {

                    "Content-Type":
                        "text/plain;charset=UTF-8"

                },

                body:
                    JSON.stringify(payload),

                signal:
                    controller.signal

            }

        );


        // Verify opaque requests separately.

        if (response.type === "opaque") {

            return {

                confirmed: false

            };

        }

        if (!response.ok) {

            throw new Error(
                "Submission request failed."
            );

        }

        const result =
            await response.json();

        return {

            confirmed:
                result.success === true &&
                result.version === BACKEND_VERSION &&
                result.savedResponses ===
                    payload.responses.length &&
                result.submissionId ===
                    payload.submissionId

        };

    } finally {

        window.clearTimeout(timeout);

    }

}


// =========================================
// CREATE RECEIPT VERIFICATION URL
// =========================================

function createReceiptURL(payload) {

    return createBackendURL(

        "receipt",

        {

            sessionId:
                payload.sessionId,

            submissionId:
                payload.submissionId

        }

    );

}


// =========================================
// VERIFY SUBMISSION RECEIPT
// =========================================

async function checkReceipt(payload) {

    const result =
        await requestBackendJSON(
            createReceiptURL(payload)
        );

    if (
        result.success !== true ||
        result.version !== BACKEND_VERSION
    ) {

        throw new Error(
            "Receipt verification unavailable."
        );

    }

    return {

        confirmed:
            result.received === true &&
            result.savedResponses ===
                payload.responses.length,

        savedResponses:
            Number(result.savedResponses || 0)

    };

}


// =========================================
// VERIFY RECEIPT WITH RETRIES
// =========================================

async function verifySubmission(payload) {

    for (
        let attempt = 0;
        attempt < MAX_RECEIPT_ATTEMPTS;
        attempt++
    ) {

        try {

            const receipt =
                await checkReceipt(payload);

            if (receipt.confirmed) {

                return true;

            }

        } catch (error) {

            // Retry temporary connection failures.

        }

        if (
            attempt <
            MAX_RECEIPT_ATTEMPTS - 1
        ) {

            await delay(
                RECEIPT_RETRY_DELAY
            );

        }

    }

    return false;

}


// =========================================
// CLEAR TEMPORARY RESPONSE MEMORY
// =========================================

function clearResponseMemory() {

    Object.keys(selectedAnswers).forEach(

        function (question) {

            delete selectedAnswers[question];

        }

    );

    if (personalMessage) {

        personalMessage.value = "";

    }

    optionButtons.forEach(function (button) {

        button.classList.remove("selected");

        button.setAttribute(
            "aria-pressed",
            "false"
        );

    });

    document.querySelectorAll(
        ".response-box"
    ).forEach(function (box) {

        box.hidden = true;

        box.textContent = "";

    });

    pendingPayload = null;

    updateCharacterCount();

}


// =========================================
// DISPLAY PREMIUM COMPLETION SCREEN
// =========================================

function showCompletionScreen(shared) {

    if (isCompleted) {

        return;

    }

    isCompleted = true;

    isSubmitted =
        shared === true;

    isNavigating = false;

    window.clearTimeout(navigationTimer);

    setResponseControlsDisabled(true);


    // Hide all eight reading pages.

    pages.forEach(function (page) {

        page.classList.remove("active");

        page.hidden = true;

        page.setAttribute(
            "aria-hidden",
            "true"
        );

    });


    // Activate premium completion layout.

    if (appContainer) {

        appContainer.classList.add(
            "is-completed"
        );

    }


    // Hide reading navigation.

    if (appHeader) {

        appHeader.hidden = true;

    }

    if (progressTrack) {

        progressTrack.hidden = true;

    }

    if (bottomNavigation) {

        bottomNavigation.hidden = true;

    }

    if (submitAllButton) {

        submitAllButton.disabled = true;

    }


    // Display existing premium thank-you screen.

    if (completionScreen) {

        completionScreen.dataset.shared =
            shared
                ? "true"
                : "false";

        completionScreen.classList.toggle(
            "without-sharing",
            !shared
        );


        // No additional delivery paragraphs.

        if (completionReceipt) {

            completionReceipt.textContent = "";

            completionReceipt.hidden = true;

        }

        completionScreen.hidden = false;

        completionScreen.setAttribute(
            "aria-hidden",
            "false"
        );

        clearResponseMemory();

    } else {

        const lastPage =
            document.querySelector(
                `.page[data-page="${TOTAL_PAGES}"]`
            );

        if (lastPage) {

            lastPage.hidden = false;

            lastPage.classList.add("active");

            lastPage.setAttribute(
                "aria-hidden",
                "false"
            );

        }

        clearResponseMemory();

        if (finalThankYou) {

            finalThankYou.hidden = false;

            finalThankYou.textContent =
                "Thank you for taking the time to hear me out.";

        }

    }

    scrollToTop(true);

    if (completionHeading) {

        completionHeading.focus({
            preventScroll: true
        });

    }

}


// =========================================
// DIRECT FINAL SUBMISSION
//
// Only the shining paper-plane icon.
//
// No confirmation pop-up.
// No visible send label.
// No routine loading messages.
// No additional buttons.
// =========================================

async function submitAllResponses() {

    if (
        isSubmitting ||
        isSubmitted ||
        isCompleted ||
        currentPage !== TOTAL_PAGES
    ) {

        return;

    }

    setStatus("", "");

    let payload;

    try {

        payload =
            pendingPayload ||
            createSubmissionPayload();

    } catch (error) {

        setStatus(
            error.message,
            "error"
        );

        return;

    }


    // Complete without transmitting empty data.

    if (!payload) {

        showCompletionScreen(false);

        return;

    }


    // Check internet connectivity.

    if (!navigator.onLine) {

        setStatus(
            "You're currently offline. Please try again.",
            "error"
        );

        return;

    }


    // Begin submission after the final icon
    // is intentionally tapped.

    isSubmitting = true;

    setResponseControlsDisabled(true);

    setArrowLoading(true);

    updateProgress();

    let confirmed = false;

    try {

        const isRetry =
            submissionAttempted;


        // Preserve identifiers for safe retries.

        pendingPayload =
            payload;


        // Check receipt before retrying.

        if (isRetry) {

            try {

                const previousReceipt =
                    await checkReceipt(payload);

                confirmed =
                    previousReceipt.confirmed;

            } catch (receiptError) {

                confirmed = false;

            }

        }


        // Submit grouped responses.

        if (!confirmed) {

            submissionAttempted = true;

            try {

                const result =
                    await sendToGoogleSheets(payload);

                confirmed =
                    result.confirmed;

            } catch (sendError) {

                console.warn(
                    "Submission request interrupted."
                );

            }

        }


        // Verify actual spreadsheet storage.

        if (!confirmed) {

            confirmed =
                await verifySubmission(payload);

        }


        // Display thank-you screen only after
        // successful verified delivery.

        if (confirmed) {

            isSubmitted = true;

            setStatus("", "");

            showCompletionScreen(true);

        } else {

            setStatus(
                "Delivery couldn't be confirmed. Please tap the arrow to retry.",
                "error"
            );

        }

    } catch (error) {

        setStatus(
            "Unable to confirm delivery. Please try again.",
            "error"
        );

    } finally {

        isSubmitting = false;

        setArrowLoading(false);

        if (isCompleted) {

            setResponseControlsDisabled(true);

        } else {

            if (!submissionAttempted) {

                pendingPayload = null;

            }


            // Preserve original payload after
            // a transmission attempt.

            setResponseControlsDisabled(
                submissionAttempted
            );

            if (submitAllButton) {

                submitAllButton.disabled = false;

                if (submissionAttempted) {

                    submitAllButton.setAttribute(
                        "aria-label",
                        "Retry sending my responses"
                    );

                } else {

                    updateSendButtonAccessibility();

                }

            }

        }

        removeOldSendLabels();

        updateProgress();

    }

}


// =========================================
// NEXT ARROW EVENTS
// =========================================

nextButtons.forEach(function (button) {

    button.addEventListener(
        "click",
        goToNextPage
    );

});


// =========================================
// PREVIOUS PAGE EVENT
// =========================================

if (backButton) {

    backButton.addEventListener(
        "click",
        goToPreviousPage
    );

}


// =========================================
// QUESTION SELECTION EVENTS
// =========================================

optionButtons.forEach(function (button) {

    button.setAttribute(
        "aria-pressed",
        "false"
    );

    button.addEventListener(

        "click",

        function () {

            handleAnswer(button);

        }

    );

});


// =========================================
// PERSONAL MESSAGE INPUT EVENT
// =========================================

if (personalMessage) {

    personalMessage.addEventListener(

        "input",

        function () {

            updateCharacterCount();

            updateSendButtonAccessibility();

        }

    );

}


// =========================================
// FINAL SHINING PAPER-PLANE ICON
// =========================================

if (submitAllButton) {

    submitAllButton.addEventListener(
        "click",
        submitAllResponses
    );

}


// =========================================
// KEYBOARD NAVIGATION
// =========================================

document.addEventListener(

    "keydown",

    function (event) {

        const activeElement =
            document.activeElement;

        const tagName =
            activeElement?.tagName;

        if (
            tagName === "INPUT" ||
            tagName === "TEXTAREA" ||
            tagName === "SELECT" ||
            tagName === "BUTTON" ||
            activeElement?.isContentEditable
        ) {

            return;

        }

        if (
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.repeat ||
            isSubmitting ||
            isCompleted ||
            submissionAttempted
        ) {

            return;

        }

        if (event.key === "ArrowRight") {

            event.preventDefault();

            goToNextPage();

        }

        if (event.key === "ArrowLeft") {

            event.preventDefault();

            goToPreviousPage();

        }

    }

);


// =========================================
// INITIALIZE WEBSITE
// =========================================

function initializeWebsite() {

    optionButtons.forEach(function (button) {

        button.disabled = false;

        button.classList.remove("selected");

        button.setAttribute(
            "aria-pressed",
            "false"
        );

    });


    // Hide personalized response containers.

    document.querySelectorAll(
        ".response-box"
    ).forEach(function (box) {

        box.hidden = true;

        box.textContent = "";

    });


    // Enable personal message area.

    if (personalMessage) {

        personalMessage.disabled = false;

    }


    // Restore the original shining arrow.

    if (submitAllButton) {

        submitAllButton.disabled = false;

        submitAllButton.innerHTML =
            originalArrowHTML;

        submitAllButton.removeAttribute(
            "aria-busy"
        );

        submitAllButton.removeAttribute(
            "title"
        );

    }


    // Remove previous Version 7.1 labels.

    removeOldSendLabels();


    // Restore reading layout.

    if (appContainer) {

        appContainer.classList.remove(
            "is-completed"
        );

    }

    if (appHeader) {

        appHeader.hidden = false;

    }

    if (progressTrack) {

        progressTrack.hidden = false;

    }

    if (bottomNavigation) {

        bottomNavigation.hidden = false;

    }


    // Hide completion screen.

    if (completionScreen) {

        completionScreen.hidden = true;

        completionScreen.setAttribute(
            "aria-hidden",
            "true"
        );

    }

    if (completionReceipt) {

        completionReceipt.hidden = true;

        completionReceipt.textContent = "";

    }


    // Explain optional sharing on Page 7,
    // keeping the final arrow visually clean.

    initializeSharingDisclosure();


    // Clear routine status messages.

    setStatus("", "");

    updateCharacterCount();

    updateSendButtonAccessibility();


    // Open first page.

    showPage(1, true);


    // Initialization logs.

    console.log(
        `Just Between Us - Version ${APP_VERSION} initialized.`
    );

    console.log(
        `Total reading pages: ${TOTAL_PAGES}`
    );

    console.log(
        "Access mode: Open"
    );

    console.log(
        "Confirmation pop-up: Disabled"
    );

    console.log(
        "Visible send label: Removed"
    );

    console.log(
        "Final button: Shining icon only"
    );

    console.log(
        `Backend version: ${BACKEND_VERSION}`
    );

}


// =========================================
// START APPLICATION
// =========================================

initializeWebsite();


// =========================================
// END OF JUST BETWEEN US
// FRONTEND VERSION 7.2
// BACKEND VERSION 7.0
// MINIMAL SEND ICON EDITION
// =========================================
