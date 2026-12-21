import {
	BUSINESS_TRIP_PARTICIPANTS, BUSINESS_TRIP_PLAN, type ProcessParticipant,
} from './BusinessTripPlan'

export interface ApplicationVersion {
	number: number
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

export function initialVersions(
	demo: boolean, createdAt: number, author = 'Вы', participants?: ProcessParticipant[]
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
	const author = application.author ?? (demo ? demoApplication.author : 'Вы')
	if (application.versions?.length) {
		for (const version of application.versions) {
			version.status ??= 0
			version.author ??= version.number === 1 ? author : 'Вы'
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
		status: 0,
		author: 'Вы',
		number,
		createdAt: Date.now(),
		note: note.trim(),
	})
	application.activeVersion = number
}
