/* Zentraler State – Live-Bindings, Reassignments nur über Setter */
export const app = document.getElementById('app');

export let config = null;
export let schema = null;
export let projects = [];
export let activity = [];
export let goals = [];
export let programs = [];
export let knowledge = [];
export let criteria = [];
export let persons = [];
export let departments = [];
export let glossary = [];
export let token = sessionStorage.getItem('gh_token') || null;
export let lang = localStorage.getItem('lang') || (navigator.language && navigator.language.indexOf('en') === 0 ? 'en' : 'de');
export let i18nDict = {};
export let reroute = function () {};

export function setToken(v) { token = v; }
export function setConfig(v) { config = v; }
export function setLangState(v) { lang = v; }
export function setI18nDict(d, fb) { i18nDict = d; i18nDict.__fallback = fb; }
export function setProjects(v) { projects = v; }
export function setReroute(fn) { reroute = fn; }

export function setState(s) {
  if (s.config !== undefined) config = s.config;
  if (s.schema !== undefined) schema = s.schema;
  if (s.projects !== undefined) projects = s.projects;
  if (s.activity !== undefined) activity = s.activity;
  if (s.goals !== undefined) goals = s.goals;
  if (s.programs !== undefined) programs = s.programs;
  if (s.knowledge !== undefined) knowledge = s.knowledge;
  if (s.criteria !== undefined) criteria = s.criteria;
  if (s.persons !== undefined) persons = s.persons;
  if (s.departments !== undefined) departments = s.departments;
  if (s.glossary !== undefined) glossary = s.glossary;
}
