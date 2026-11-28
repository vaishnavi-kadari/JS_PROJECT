const USERS_STORAGE_KEY = "comfy-users";
const SESSION_STORAGE_KEY = "comfy-session";

const form = document.getElementById("auth-form");
const nameField = document.getElementById("name-field");
const confirmField = document.getElementById("confirm-field");
const passwordHint = document.getElementById("password-hint");
const nameInput = document.getElementById("auth-name");
const emailInput = document.getElementById("auth-email");
const passwordInput = document.getElementById("auth-password");
const confirmInput = document.getElementById("auth-confirm");
const statusMessage = document.getElementById("auth-status");
const submitButton = document.getElementById("auth-submit");
const signupTab = document.getElementById("signup-tab");
const signinTab = document.getElementById("signin-tab");
const accountPanel = document.getElementById("account-panel");
const accountGreeting = document.getElementById("account-greeting");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const namePattern = /^[A-Za-z][A-Za-z' -]{1,49}$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;
let mode = "signup";

function showStatus(message, state) {
    statusMessage.textContent = message;
    statusMessage.dataset.state = state || "error";
}

function getUsers() {
    const savedUsers = localStorage.getItem(USERS_STORAGE_KEY);
    if (!savedUsers) return [];

    const users = JSON.parse(savedUsers);
    if (!Array.isArray(users) || users.some(user =>
        !user || typeof user.email !== "string" ||
        typeof user.passwordHash !== "string" || typeof user.salt !== "string" ||
        typeof user.name !== "string"
    )) {
        throw new Error("Saved account data is invalid. Clear the comfy-users entry in local storage and try again.");
    }

    return users;
}

function bytesToHex(bytes) {
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
    return new Uint8Array(hex.match(/.{2}/g).map(byte => parseInt(byte, 16)));
}

async function hashPassword(password, salt) {
    const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    );
    const hash = await crypto.subtle.deriveBits({
        name: "PBKDF2",
        salt: hexToBytes(salt),
        iterations: 120000,
        hash: "SHA-256"
    }, key, 256);
    return bytesToHex(new Uint8Array(hash));
}

function setMode(nextMode) {
    mode = nextMode;
    const isSignup = mode === "signup";
    nameField.hidden = !isSignup;
    confirmField.hidden = !isSignup;
    nameInput.required = isSignup;
    confirmInput.required = isSignup;
    passwordInput.autocomplete = isSignup ? "new-password" : "current-password";
    passwordHint.hidden = !isSignup;
    submitButton.textContent = isSignup ? "Create account" : "Sign in";
    signupTab.setAttribute("aria-pressed", String(isSignup));
    signinTab.setAttribute("aria-pressed", String(!isSignup));
    statusMessage.textContent = "";
    statusMessage.dataset.state = "";
}

function findUser(email) {
    return getUsers().find(user => user.email.toLowerCase() === email.toLowerCase());
}

function showSignedIn(user) {
    form.hidden = true;
    document.querySelector(".auth-tabs").hidden = true;
    accountPanel.hidden = false;
    accountGreeting.textContent = `You are signed in as ${user.name} (${user.email}).`;
}

function validateForm() {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (mode === "signup" && !namePattern.test(nameInput.value.trim())) {
        showStatus("Enter a name with 2–50 letters, spaces, apostrophes, or hyphens.");
        nameInput.focus();
        return false;
    }
    if (!emailPattern.test(email)) {
        showStatus("Enter a valid email address.");
        emailInput.focus();
        return false;
    }
    if (!password) {
        showStatus("Enter a password.");
        passwordInput.focus();
        return false;
    }
    if (mode === "signup" && !passwordPattern.test(password)) {
        showStatus("Password must be at least 8 characters and include uppercase, lowercase, a number, and a symbol.");
        passwordInput.focus();
        return false;
    }
    if (mode === "signup" && password !== confirmInput.value) {
        showStatus("Passwords do not match.");
        confirmInput.focus();
        return false;
    }
    return true;
}

function completeSignIn(user) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
        name: user.name,
        email: user.email
    }));
    showStatus("Signed in successfully.", "success");
    window.location.href = "./index.html";
}

signupTab.addEventListener("click", () => setMode("signup"));
signinTab.addEventListener("click", () => setMode("signin"));

emailInput.addEventListener("input", () => {
    if (mode === "signup" && emailPattern.test(emailInput.value.trim())) {
        try {
            if (findUser(emailInput.value.trim())) setMode("signin");
        } catch (error) {
            showStatus(error.message);
        }
    }
});

form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!validateForm()) return;

    try {
        const email = emailInput.value.trim();
        const users = getUsers();
        const existingUser = users.find(user => user.email.toLowerCase() === email.toLowerCase());

        if (mode === "signup") {
            if (existingUser) {
                setMode("signin");
                showStatus("An account already uses this email. Sign in instead.");
                passwordInput.focus();
                return;
            }

            const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
            const user = {
                name: nameInput.value.trim(),
                email,
                salt,
                passwordHash: await hashPassword(passwordInput.value, salt)
            };
            users.push(user);
            localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
            completeSignIn(user);
            return;
        }

        if (!existingUser) {
            setMode("signup");
            showStatus("No account was found for this email. Create an account instead.");
            nameInput.focus();
            return;
        }
        if (existingUser.passwordHash !== await hashPassword(passwordInput.value, existingUser.salt)) {
            showStatus("Incorrect password. Try again.");
            passwordInput.focus();
            return;
        }

        completeSignIn(existingUser);
    } catch (error) {
        showStatus(error instanceof SyntaxError
            ? "Saved account data could not be read. Clear the comfy-users entry in local storage and try again."
            : `Account could not be saved or loaded: ${error.message}`);
    }
});

document.getElementById("signout-button").addEventListener("click", () => {
    try {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        accountPanel.hidden = true;
        form.hidden = false;
        document.querySelector(".auth-tabs").hidden = false;
        emailInput.value = "";
        passwordInput.value = "";
        setMode("signin");
        showStatus("You have been signed out.", "success");
    } catch (error) {
        showStatus(`Could not sign out: ${error.message}`);
    }
});

try {
    const session = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || "null");
    if (session && typeof session.email === "string" && typeof session.name === "string") {
        showSignedIn(session);
    }
} catch (error) {
    showStatus(`Saved sign-in could not be loaded: ${error.message}`);
}
