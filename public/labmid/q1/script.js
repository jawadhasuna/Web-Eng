const form = document.getElementById("booking-form");
const status = document.getElementById("booking-status");

form.addEventListener("submit", (event) => {
  event.preventDefault();

  // Clear any previous error messages before checking again.
  document.getElementById("full-name-error").textContent = "";
  document.getElementById("email-error").textContent = "";
  document.getElementById("sport-error").textContent = "";
  status.textContent = "";

  const fullName = document.getElementById("full-name").value.trim();
  const email = document.getElementById("email").value.trim();
  const sport = document.getElementById("sport").value;

  let hasError = false;

  if (fullName === "") {
    document.getElementById("full-name-error").textContent = "Full name is required.";
    hasError = true;
  }

  if (email === "") {
    document.getElementById("email-error").textContent = "Email is required.";
    hasError = true;
  } else if (!email.includes("@")) {
    document.getElementById("email-error").textContent = "Email must contain @.";
    hasError = true;
  }

  if (sport === "") {
    document.getElementById("sport-error").textContent = "Please select a sport.";
    hasError = true;
  }

  if (!hasError) {
    status.textContent = "Booked " + fullName + " for " + sport + ".";
  }
});
