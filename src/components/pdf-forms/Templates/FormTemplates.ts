// ============================================================
// PDF Forms - Built-in Form Templates
// ============================================================

import type { FormTemplate } from "@/types/pdfForms"

export const FORM_TEMPLATES: readonly FormTemplate[] = [
  {
    id: "contact-form",
    name: "Contact Form",
    description: "Basic contact information form",
    category: "Business",
    icon: "Mail",
    fields: [
      { type: "text", name: "Full Name", page: 1, position: { x: 50, y: 80, width: 250, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Enter your name", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Name is required" }], options: [], tabIndex: 1 },
      { type: "email", name: "Email", page: 1, position: { x: 50, y: 130, width: 250, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Enter your email", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Email is required" }, { type: "email", message: "Invalid email" }], options: [], tabIndex: 2 },
      { type: "phone", name: "Phone", page: 1, position: { x: 50, y: 180, width: 250, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Enter your phone", tooltip: "", defaultValue: "", value: "", required: false, readOnly: false, hidden: false, disabled: false, validation: [], options: [], tabIndex: 3 },
      { type: "multilineText", name: "Message", page: 1, position: { x: 50, y: 230, width: 250, height: 100, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Enter your message", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Message is required" }], options: [], tabIndex: 4 },
    ],
  },
  {
    id: "job-application",
    name: "Job Application",
    description: "Employment application form",
    category: "HR",
    icon: "Briefcase",
    fields: [
      { type: "text", name: "First Name", page: 1, position: { x: 50, y: 80, width: 200, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "First Name", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [], tabIndex: 1 },
      { type: "text", name: "Last Name", page: 1, position: { x: 270, y: 80, width: 200, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Last Name", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [], tabIndex: 2 },
      { type: "email", name: "Email", page: 1, position: { x: 50, y: 130, width: 420, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Email Address", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }, { type: "email", message: "Invalid email" }], options: [], tabIndex: 3 },
      { type: "phone", name: "Phone", page: 1, position: { x: 50, y: 180, width: 200, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Phone Number", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [], tabIndex: 4 },
      { type: "date", name: "Available Start Date", page: 1, position: { x: 270, y: 180, width: 200, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Start Date", tooltip: "", defaultValue: "", value: "", required: false, readOnly: false, hidden: false, disabled: false, validation: [], options: [], tabIndex: 5 },
      { type: "dropdown", name: "Position", page: 1, position: { x: 50, y: 230, width: 420, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Select Position", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [{ id: "1", label: "Software Engineer", value: "software_engineer" }, { id: "2", label: "Product Manager", value: "product_manager" }, { id: "3", label: "Designer", value: "designer" }], tabIndex: 6 },
      { type: "multilineText", name: "Cover Letter", page: 1, position: { x: 50, y: 280, width: 420, height: 120, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Tell us about yourself...", tooltip: "", defaultValue: "", value: "", required: false, readOnly: false, hidden: false, disabled: false, validation: [], options: [], tabIndex: 7 },
      { type: "signature", name: "Signature", page: 1, position: { x: 50, y: 420, width: 200, height: 60, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#000000", borderWidth: 1, cornerRadius: 0, padding: 4, opacity: 1, alignment: "left" }, placeholder: "", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Signature required" }], options: [], tabIndex: 8 },
    ],
  },
  {
    id: "registration-form",
    name: "Registration Form",
    description: "User registration form",
    category: "Web",
    icon: "UserPlus",
    fields: [
      { type: "text", name: "Username", page: 1, position: { x: 50, y: 80, width: 300, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Choose a username", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }, { type: "minLength", value: 3, message: "Min 3 characters" }], options: [], tabIndex: 1 },
      { type: "email", name: "Email", page: 1, position: { x: 50, y: 130, width: 300, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Email address", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }, { type: "email", message: "Invalid email" }], options: [], tabIndex: 2 },
      { type: "password", name: "Password", page: 1, position: { x: 50, y: 180, width: 300, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Create a password", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }, { type: "minLength", value: 8, message: "Min 8 characters" }], options: [], tabIndex: 3 },
      { type: "checkbox", name: "I agree to Terms", page: 1, position: { x: 50, y: 230, width: 20, height: 20, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 2, padding: 4, opacity: 1, alignment: "left" }, placeholder: "", tooltip: "", defaultValue: "false", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "You must agree" }], options: [], tabIndex: 4 },
    ],
  },
  {
    id: "invoice",
    name: "Invoice",
    description: "Invoice with fields",
    category: "Finance",
    icon: "FileText",
    fields: [
      { type: "text", name: "Invoice Number", page: 1, position: { x: 350, y: 50, width: 150, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "bold", fontStyle: "normal", textColor: "#000000", backgroundColor: "#f3f4f6", borderColor: "#d1d5db", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "INV-001", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [], tabIndex: 1 },
      { type: "date", name: "Invoice Date", page: 1, position: { x: 350, y: 100, width: 150, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Date", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [], tabIndex: 2 },
      { type: "text", name: "Client Name", page: 1, position: { x: 50, y: 100, width: 250, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Client Name", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [], tabIndex: 3 },
      { type: "email", name: "Client Email", page: 1, position: { x: 50, y: 150, width: 250, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "client@email.com", tooltip: "", defaultValue: "", value: "", required: false, readOnly: false, hidden: false, disabled: false, validation: [{ type: "email", message: "Invalid email" }], options: [], tabIndex: 4 },
    ],
  },
  {
    id: "survey",
    name: "Survey Form",
    description: "Customer satisfaction survey",
    category: "Research",
    icon: "ClipboardList",
    fields: [
      { type: "radio", name: "Satisfaction", page: 1, position: { x: 50, y: 80, width: 20, height: 20, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 10, padding: 4, opacity: 1, alignment: "left" }, placeholder: "", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [{ id: "1", label: "Very Satisfied", value: "5" }, { id: "2", label: "Satisfied", value: "4" }, { id: "3", label: "Neutral", value: "3" }, { id: "4", label: "Dissatisfied", value: "2" }, { id: "5", label: "Very Dissatisfied", value: "1" }], tabIndex: 1 },
      { type: "multilineText", name: "Feedback", page: 1, position: { x: 50, y: 150, width: 400, height: 120, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Share your feedback...", tooltip: "", defaultValue: "", value: "", required: false, readOnly: false, hidden: false, disabled: false, validation: [], options: [], tabIndex: 2 },
      { type: "checkbox", name: "Recommend", page: 1, position: { x: 50, y: 300, width: 20, height: 20, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 2, padding: 4, opacity: 1, alignment: "left" }, placeholder: "", tooltip: "", defaultValue: "false", value: "", required: false, readOnly: false, hidden: false, disabled: false, validation: [], options: [], tabIndex: 3 },
    ],
  },
  {
    id: "medical-form",
    name: "Medical Form",
    description: "Patient intake form",
    category: "Healthcare",
    icon: "Heart",
    fields: [
      { type: "text", name: "Patient Name", page: 1, position: { x: 50, y: 80, width: 250, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Full Name", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [], tabIndex: 1 },
      { type: "date", name: "Date of Birth", page: 1, position: { x: 50, y: 130, width: 150, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "DOB", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [], tabIndex: 2 },
      { type: "phone", name: "Emergency Contact", page: 1, position: { x: 50, y: 180, width: 200, height: 32, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "Emergency Phone", tooltip: "", defaultValue: "", value: "", required: true, readOnly: false, hidden: false, disabled: false, validation: [{ type: "required", message: "Required" }], options: [], tabIndex: 3 },
      { type: "multilineText", name: "Allergies", page: 1, position: { x: 50, y: 230, width: 400, height: 80, rotation: 0 }, appearance: { fontFamily: "Helvetica", fontSize: 12, fontWeight: "normal", fontStyle: "normal", textColor: "#000000", backgroundColor: "#ffffff", borderColor: "#cccccc", borderWidth: 1, cornerRadius: 4, padding: 8, opacity: 1, alignment: "left" }, placeholder: "List any allergies...", tooltip: "", defaultValue: "", value: "", required: false, readOnly: false, hidden: false, disabled: false, validation: [], options: [], tabIndex: 4 },
    ],
  },
]

// --- Get Templates by Category ---
export function getTemplatesByCategory(category: string): readonly FormTemplate[] {
  return FORM_TEMPLATES.filter((t) => t.category === category)
}

// --- Get Template by ID ---
export function getTemplateById(id: string): FormTemplate | undefined {
  return FORM_TEMPLATES.find((t) => t.id === id)
}

// --- Get All Categories ---
export function getTemplateCategories(): readonly string[] {
  return [...new Set(FORM_TEMPLATES.map((t) => t.category))]
}
