export enum SlashMenuGroupKey {
  AppFlowyAI = 'appflowyAI',
  BasicBlocks = 'basicBlocks',
  Media = 'media',
  Database = 'database',
  AdvancedBlocks = 'advancedBlocks',
  Inline = 'inline',
  Actions = 'actions',
  TurnInto = 'turnInto',
  Color = 'color',
}

export interface SlashMenuOptionBase {
  key: string;
  label: string;
  keywords: string[];
  aliases?: string[];
  /** Highlight this option when the search is exactly this, even if others match too. */
  exactQuery?: string;
  shortcut?: string;
  /** Listed only once the search is the start of an alias, so the open menu stays short. */
  searchOnly?: boolean;
  disabled?: boolean;
  group: SlashMenuGroupKey;
}

export interface SlashMenuFilterContext {
  searchText?: string;
  isInsideSimpleTableCell?: boolean;
  isInsideAIMeeting?: boolean;
  isTemplateDocument?: boolean;
  isInsideColumns?: boolean;
}

export const SLASH_MENU_GROUP_ORDER = [
  SlashMenuGroupKey.AppFlowyAI,
  SlashMenuGroupKey.BasicBlocks,
  SlashMenuGroupKey.Media,
  SlashMenuGroupKey.Database,
  SlashMenuGroupKey.AdvancedBlocks,
  SlashMenuGroupKey.Inline,
  SlashMenuGroupKey.Actions,
  SlashMenuGroupKey.TurnInto,
  SlashMenuGroupKey.Color,
] as const;

export const SIMPLE_TABLE_EXCLUDED_OPTION_KEYS = new Set([
  'aiTranscript',
  'document',
  'columns2',
  'columns3',
  'columns4',
  'columns5',
  'duplicateBlock',
  'deleteBlock',
  'turn-text',
  'turn-heading-1',
  'turn-heading-2',
  'turn-heading-3',
  'turn-bulleted-list',
  'turn-numbered-list',
  'turn-todo',
  'turn-toggle',
  'turn-quote',
  'turn-callout',
  'turn-code',
  'askAIAnything',
  'continueWriting',
  'simpleTable',
  'grid',
  'linkedGrid',
  'board',
  'linkedKanban',
  'calendar',
  'linkedCalendar',
  'timeline',
  'linkedTimeline',
  'dashboard',
  'linkedDashboard',
  'list',
  'linkedList',
  'databaseGallery',
  'linkedGallery',
  'feed',
  'linkedFeed',
  'chart',
  'linkedChart',
  'outline',
]);

export const AI_MEETING_EXCLUDED_OPTION_KEYS = new Set([
  'aiTranscript',
  'columns2',
  'columns3',
  'columns4',
  'columns5',
  'duplicateBlock',
  'deleteBlock',
  'turn-text',
  'turn-heading-1',
  'turn-heading-2',
  'turn-heading-3',
  'turn-bulleted-list',
  'turn-numbered-list',
  'turn-todo',
  'turn-toggle',
  'turn-quote',
  'turn-callout',
  'turn-code',
  'askAIAnything',
  'continueWriting',
  'simpleTable',
  'grid',
  'linkedGrid',
  'board',
  'linkedKanban',
  'calendar',
  'linkedCalendar',
  'timeline',
  'linkedTimeline',
  'dashboard',
  'linkedDashboard',
  'list',
  'linkedList',
  'databaseGallery',
  'linkedGallery',
  'feed',
  'linkedFeed',
  'chart',
  'linkedChart',
  'outline',
  'video',
  'pdf',
]);

export function matchesSlashMenuOption(option: SlashMenuOptionBase, searchText?: string) {
  const query = searchText?.trim().toLowerCase();

  if (option.searchOnly) {
    return Boolean(query && query.length > 1 && option.aliases?.some((alias) => alias.startsWith(query)));
  }

  if (!query) return true;

  return [option.key, option.label, option.shortcut, ...(option.keywords ?? []), ...(option.aliases ?? [])].some(
    (value) => value?.toLowerCase().includes(query)
  );
}

export function filterSlashMenuOptions<T extends SlashMenuOptionBase>(options: T[], context: SlashMenuFilterContext) {
  return options.filter((option) => {
    if (option.disabled) return false;
    // The row-template draft can store databases and references, but cannot own new child pages.
    if (context.isTemplateDocument && option.key === 'document') return false;
    if (context.isInsideColumns && option.key.startsWith('columns')) return false;
    if (context.isInsideSimpleTableCell && SIMPLE_TABLE_EXCLUDED_OPTION_KEYS.has(option.key)) return false;
    if (context.isInsideAIMeeting && AI_MEETING_EXCLUDED_OPTION_KEYS.has(option.key)) return false;

    return matchesSlashMenuOption(option, context.searchText);
  });
}

export function groupSlashMenuOptions<T extends SlashMenuOptionBase>(options: T[]) {
  return SLASH_MENU_GROUP_ORDER.map((group) => ({
    group,
    options: options.filter((option) => option.group === group),
  })).filter(({ options }) => options.length > 0);
}
