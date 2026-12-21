import {
	BUSINESS_TRIP_PARTICIPANTS, BUSINESS_TRIP_PLAN, type ProcessParticipant,
} from './BusinessTripPlan'

export const DEFAULT_APPLICATION_AUTHOR = 'Орлов П.С.'

export interface ApplicationVersion {
	number: number
	sourceVersion?: number
	label?: string
	updatedAt?: number
	status: number
	author: string
	createdAt: number
	note: string
	plan?: typeof BUSINESS_TRIP_PLAN
	participants: ProcessParticipant[]
	documentViewRoles: Record<string, string>
}

export interface VersionedApplication {
	id: string
	author?: string
	createdAt?: number
	activeVersion: number
	versions: ApplicationVersion[]
}

interface VersionTreeNode {
	number: number
	label: string
	children: VersionTreeNode[]
	handler?: () => void
}

export function buildVersionTree(
	versions: ApplicationVersion[],
	onNodeClick?: (node: VersionTreeNode) => void
) {
	const roots: VersionTreeNode[] = []
	const nodes = new Map<number, VersionTreeNode>()
	const orderedVersions = [...versions].sort((first, second) => first.number - second.number)
	for (const { number, sourceVersion } of orderedVersions) {
		const node: VersionTreeNode = {
			number,
			label: `версия ${number}`,
			children: [],
			handler: () => onNodeClick?.(node),
		}
		const parent = sourceVersion === undefined ? undefined : nodes.get(sourceVersion)
		const siblings = parent?.children ?? roots
		siblings.push(node)
		nodes.set(node.number, node)
	}
	return roots
}

function normalizeAuthor(author: string | undefined, fallback: string) {
	if (author === 'Вы' || author === 'Орлов' || author === 'Орлов Павел Сергеевич') {
		return DEFAULT_APPLICATION_AUTHOR
	}
	return author || fallback
}

export function initialVersions(
	demo: boolean,
	createdAt: number,
	author = DEFAULT_APPLICATION_AUTHOR,
	participants?: ProcessParticipant[]
) {
	const first: ApplicationVersion = {
		number: 1,
		status: 0,
		author,
		createdAt,
		note: '',
		plan: demo ? structuredClone(BUSINESS_TRIP_PLAN) : undefined,
		participants: (participants ?? (demo ? BUSINESS_TRIP_PARTICIPANTS : [])).map(entry => ({ ...entry })),
		documentViewRoles: {},
	}
	return { activeVersion: 1, versions: [first] }
}

export function migrateVersions(
	application: VersionedApplication, demoApplication: { id: string; createdAt: number; author: string }
) {
	const demo = application.id === demoApplication.id
	const author = normalizeAuthor(
		application.author,
		demo ? demoApplication.author : DEFAULT_APPLICATION_AUTHOR
	)
	application.author = author
	if (application.versions?.length) {
		for (const version of application.versions) {
			version.status ??= 0
			version.author = normalizeAuthor(
				version.author,
				version.number === 1 ? author : DEFAULT_APPLICATION_AUTHOR
			)
		}
		return
	}
	const legacy = application as VersionedApplication & {
		version?: string
		processParticipants?: ProcessParticipant[]
	}
	Object.assign(application, initialVersions(
		demo, application.createdAt ?? (demo ? demoApplication.createdAt : Date.now()), author, legacy.processParticipants
	))
	delete legacy.version
	delete legacy.processParticipants
}

export function nextVersion(application: VersionedApplication) {
	return Math.max(...application.versions.map(version => version.number)) + 1
}

export function copyVersion(application: VersionedApplication, source: ApplicationVersion, note: string) {
	const number = nextVersion(application)
	const snapshot: ApplicationVersion = JSON.parse(JSON.stringify(source))
	application.versions.push({
		...snapshot,
		label: undefined,
		updatedAt: undefined,
		status: 0,
		author: DEFAULT_APPLICATION_AUTHOR,
		number,
		sourceVersion: source.number,
		createdAt: Date.now(),
		note: note.trim(),
	})
	application.activeVersion = number
}
