(() => {
  "use strict";

  const form = document.getElementById("admissionForm");
  const notice = document.getElementById("formNotice");
  const submitButton = document.getElementById("submitButton");
  const csrfInput = document.getElementById("csrfToken");
  const progressBar = document.getElementById("progressBar");
  const progressFill = document.getElementById("progressFill");
  const progressText = document.getElementById("progressText");
  const siblingDetails = document.getElementById("siblingDetails");
  const signatureCanvas = document.getElementById("signatureCanvas");
  const signatureInput = document.getElementById("signature");
  const signatureContext = signatureCanvas.getContext("2d");
  let tokenReady = false;
  let drawing = false;
  let hasSignature = false;

  const coachingByStream = {
    "Science – PCMB": ["JEE", "NEET", "KCET", "NDA"],
    "Science – PCMC": ["JEE", "NEET", "KCET", "NDA"],
    "Commerce – CEBA": ["CA", "CS", "CMA", "NDA"],
    "Commerce – SEBA": ["CA", "CS", "CMA", "NDA"]
  };

  const today = new Date();
  const todayString = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  document.getElementById("dob").max = todayString;
  document.getElementById("declarationDate").max = todayString;
  document.getElementById("declarationDate").value = todayString;

  function showNotice(message, type) {
    notice.textContent = message;
    notice.className = `notice notice-${type}`;
    notice.hidden = false;
  }

  function clearNotice() {
    notice.hidden = true;
    notice.textContent = "";
    notice.className = "notice";
  }

  function errorElement(name) {
    return document.getElementById(`error-${name}`);
  }

  function clearFieldError(name) {
    const error = errorElement(name);
    if (error) error.textContent = "";
    form.querySelectorAll(`[name="${CSS.escape(name)}"]`).forEach((input) => {
      input.removeAttribute("aria-invalid");
    });
  }

  function setFieldError(name, message) {
    const error = errorElement(name);
    if (error) error.textContent = message;
    form.querySelectorAll(`[name="${CSS.escape(name)}"]`).forEach((input) => {
      input.setAttribute("aria-invalid", "true");
    });
  }

  function selectedValue(name) {
    const selected = form.querySelector(`[name="${name}"]:checked`);
    return selected ? selected.value : "";
  }

  function updateSiblingFields() {
    const isSibling = selectedValue("siblings") === "Yes";
    siblingDetails.hidden = !isSibling;
    ["siblingName", "siblingClass"].forEach((id) => {
      const input = document.getElementById(id);
      input.disabled = !isSibling;
      input.required = isSibling;
      if (!isSibling) {
        input.value = "";
        clearFieldError(input.name);
      }
    });
    updateProgress();
  }

  function updateCoachingOptions() {
    const stream = selectedValue("stream");
    const optionsContainer = document.getElementById("coachingOptions");
    const options = coachingByStream[stream] || [];
    optionsContainer.replaceChildren();
    if (!options.length) {
      const placeholder = document.createElement("span");
      placeholder.className = "option-placeholder";
      placeholder.textContent = "Select a course to view coaching options.";
      optionsContainer.append(placeholder);
      return;
    }

    options.forEach((value) => {
      const label = document.createElement("label");
      label.className = "choice coaching-option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "coaching[]";
      input.value = value;
      input.addEventListener("change", updateProgress);
      const text = document.createElement("span");
      text.textContent = value;
      label.append(input, text);
      optionsContainer.append(label);
    });
    document.getElementById("coachingHint").textContent = `Select any coaching programme(s) relevant to ${stream}. Selection is optional.`;
  }

  function isSatisfied(progressField) {
    if (progressField.matches('input[type="checkbox"]')) return progressField.checked;
    if (progressField.type === "radio") return Boolean(selectedValue(progressField.name));
    if (progressField.type === "date") return Boolean(progressField.value);
    return Boolean(progressField.value.trim());
  }

  function updateProgress() {
    const units = [...form.querySelectorAll("[data-progress]")];
    const completed = units.filter((unit) => {
      const controls = [...unit.querySelectorAll("input[required], select[required], textarea[required]")]
        .filter((control) => !control.disabled);
      if (!controls.length) return false;
      const radioNames = new Set(controls.filter((control) => control.type === "radio").map((control) => control.name));
      const satisfiedRadios = [...radioNames].every((name) => Boolean(selectedValue(name)));
      const requiredValues = controls.filter((control) => control.type !== "radio");
      return satisfiedRadios && requiredValues.every(isSatisfied);
    }).length;
    const percentage = units.length ? Math.round((completed / units.length) * 100) : 0;
    progressFill.style.width = `${percentage}%`;
    progressText.textContent = `${percentage}%`;
    progressBar.setAttribute("aria-valuenow", String(percentage));
  }

  function validDate(value) {
    if (!value) return false;
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return false;
    const [year, month, day] = value.split("-").map(Number);
    return date.getFullYear() === year && date.getMonth() + 1 === month && date.getDate() === day && value <= todayString;
  }

  function validateForm() {
    form.querySelectorAll(".field-error").forEach((error) => { error.textContent = ""; });
    form.querySelectorAll('[aria-invalid="true"]').forEach((control) => control.removeAttribute("aria-invalid"));
    const errors = {};
    const value = (name) => String(form.elements.namedItem(name)?.value || "").trim();
    const add = (name, message) => { errors[name] = message; };

    if (!value("studentName")) add("studentName", "Enter the student's name.");
    if (!selectedValue("gender")) add("gender", "Select a gender.");
    if (!validDate(value("dob"))) add("dob", "Enter a valid date of birth that is not in the future.");
    if (value("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value("email"))) add("email", "Enter a valid email address.");
    if (!selectedValue("stream")) add("stream", "Select a preferred stream and course.");
    if (!selectedValue("siblings")) add("siblings", "Select Yes or No.");
    if (selectedValue("siblings") === "Yes") {
      if (!value("siblingName")) add("siblingName", "Enter the sibling's name.");
      if (!value("siblingClass")) add("siblingClass", "Enter the sibling's class.");
    }
    if (!value("transport")) add("transport", "Select a transport preference.");
    if (!selectedValue("language")) add("language", "Select a second language.");
    ["fatherName", "motherName", "address", "parentGuardianName"].forEach((name) => {
      if (!value(name)) add(name, "This field is required.");
    });
    ["fatherMobile", "motherMobile", "guardianMobile", "referenceMobile"].forEach((name) => {
      const phone = value(name);
      if (name === "fatherMobile" && !phone) add(name, "Enter a 10-digit Indian mobile number.");
      else if (phone && !/^[6-9]\d{9}$/.test(phone)) add(name, "Enter a valid 10-digit Indian mobile number starting with 6–9.");
    });
    if (!validDate(value("declarationDate"))) add("declarationDate", "Enter a valid declaration date that is not in the future.");
    if (!document.getElementById("declaration").checked) add("declaration", "Accept the declaration to continue.");

    Object.entries(errors).forEach(([name, message]) => setFieldError(name, message));
    if (Object.keys(errors).length) {
      const first = form.querySelector('[aria-invalid="true"]');
      if (first) {
        first.focus({ preventScroll: true });
        first.closest(".field, fieldset")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return false;
    }
    return true;
  }

  function resizeSignatureCanvas() {
    const rect = signatureCanvas.getBoundingClientRect();
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const previous = hasSignature ? signatureCanvas.toDataURL("image/png") : "";
    signatureCanvas.width = Math.max(1, Math.round(rect.width * ratio));
    signatureCanvas.height = Math.max(1, Math.round(rect.height * ratio));
    signatureContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    signatureContext.lineWidth = 2.2;
    signatureContext.lineCap = "round";
    signatureContext.lineJoin = "round";
    signatureContext.strokeStyle = "#9e1b32";
    if (previous) {
      const image = new Image();
      image.onload = () => signatureContext.drawImage(image, 0, 0, rect.width, rect.height);
      image.src = previous;
    }
  }

  function canvasPoint(event) {
    const rect = signatureCanvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  signatureCanvas.addEventListener("pointerdown", (event) => {
    drawing = true;
    hasSignature = true;
    signatureCanvas.setPointerCapture(event.pointerId);
    const point = canvasPoint(event);
    signatureContext.beginPath();
    signatureContext.moveTo(point.x, point.y);
    signatureContext.lineTo(point.x + 0.01, point.y + 0.01);
    signatureContext.stroke();
  });
  signatureCanvas.addEventListener("pointermove", (event) => {
    if (!drawing) return;
    const point = canvasPoint(event);
    signatureContext.lineTo(point.x, point.y);
    signatureContext.stroke();
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
    signatureCanvas.addEventListener(eventName, () => { drawing = false; });
  });
  document.getElementById("clearSignature").addEventListener("click", () => {
    signatureContext.clearRect(0, 0, signatureCanvas.width, signatureCanvas.height);
    signatureInput.value = "";
    hasSignature = false;
  });
  window.addEventListener("resize", resizeSignatureCanvas);

  document.querySelectorAll('input[type="tel"]').forEach((input) => {
    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 10);
      clearFieldError(input.name);
    });
  });
  form.addEventListener("input", (event) => {
    if (event.target.name) clearFieldError(event.target.name.replace(/\[\]$/, ""));
    clearNotice();
    updateProgress();
  });
  form.addEventListener("change", (event) => {
    if (event.target.name === "siblings") updateSiblingFields();
    if (event.target.name === "stream") {
      updateCoachingOptions();
      clearFieldError("stream");
    }
    if (event.target.name) clearFieldError(event.target.name.replace(/\[\]$/, ""));
    updateProgress();
  });

  async function loadCsrfToken() {
    try {
      const response = await fetch("submit.php", { headers: { Accept: "application/json" } });
      const result = await response.json();
      if (!response.ok || !result.csrfToken) throw new Error(result.message || "Unable to initialize the secure form.");
      csrfInput.value = result.csrfToken;
      tokenReady = true;
      submitButton.disabled = false;
    } catch (error) {
      showNotice("The secure form could not be initialized. Please refresh the page or contact the college.", "error");
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearNotice();
    if (!tokenReady) {
      showNotice("The secure form is still initializing. Please try again in a moment.", "error");
      return;
    }
    if (!validateForm()) return;

    submitButton.disabled = true;
    submitButton.classList.add("is-loading");
    submitButton.querySelector(".button-label").textContent = "Submitting...";
    if (hasSignature) signatureInput.value = signatureCanvas.toDataURL("image/png");

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" }
      });
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error("The enquiry service returned an unexpected response. Your information is still on this page; please try again later.");
      }
      if (!response.ok) {
        if (result.errors && typeof result.errors === "object") {
          Object.entries(result.errors).forEach(([name, message]) => setFieldError(name, message));
          const first = form.querySelector('[aria-invalid="true"]');
          first?.focus({ preventScroll: true });
          first?.closest(".field, fieldset")?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (result.csrfToken) csrfInput.value = result.csrfToken;
        throw new Error(result.message || "Your enquiry could not be submitted. Please try again.");
      }

      form.reset();
      csrfInput.value = result.csrfToken;
      document.getElementById("declarationDate").value = todayString;
      updateSiblingFields();
      updateCoachingOptions();
      signatureContext.clearRect(0, 0, signatureCanvas.width, signatureCanvas.height);
      signatureInput.value = "";
      hasSignature = false;
      updateProgress();
      showNotice("Thank you! Your PUC admission enquiry has been submitted successfully. Our admission team will contact you shortly.", "success");
      notice.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (error) {
      const message = error instanceof TypeError
        ? "We could not reach the enquiry service. Your information is still on this page; check your connection and try again."
        : error.message || "Your enquiry could not be submitted. Please try again.";
      showNotice(message, "error");
    } finally {
      submitButton.disabled = false;
      submitButton.classList.remove("is-loading");
      submitButton.querySelector(".button-label").textContent = "Submit Enquiry";
    }
  });

  resizeSignatureCanvas();
  updateProgress();
  loadCsrfToken();
})();
