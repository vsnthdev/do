import { type Command } from "commander";
import { $ } from 'bnx'
import prompt from 'prompts'
import open from 'open'

function convertToHttpUrl(gitUrl: string): string {
    let url = gitUrl.trim()

    if (url.startsWith('https://') || url.startsWith('http://')) {
        return url.replace('.git', '')
    }

    if (url.startsWith('ssh://')) {
        url = url.replace('ssh://', '')
    }

    if (url.startsWith('git@')) {
        url = url.replace('git@', '')
    }

    if (url.includes('@')) {
        url = url.split('@').pop() || url
    }

    if (url.includes(':')) {
        url = url.replace(':', '/')
    }

    url = url.replace('.git', '')

    return `https://${url}`
}

function getBranchUrl(baseUrl: string, branch: string): string {
    if (baseUrl.includes('codeberg.org')) {
        return `${baseUrl}/src/branch/${branch}`
    }
    return `${baseUrl}/tree/${branch}`
}

async function openUrl(url: string) {
    await open(url)
}

async function action(name?: string) {
    const [branchResult, rawResult] = await Promise.all([
        $`git rev-parse --abbrev-ref HEAD`,
        $`git remote -v`,
    ])

    const branch = branchResult.trim()

    const remotes = new Map<string, string>()

    for (const line of rawResult.trim().split('\n')) {
        if (!line.trim()) continue
        const [remoteName, rest] = line.split('\t')
        const gitUrl = rest?.split(' ').shift()?.trim()
        if (!remoteName || !gitUrl) continue
        if (!remotes.has(remoteName.trim())) {
            remotes.set(remoteName.trim(), gitUrl)
        }
    }

    if (name) {
        const gitUrl = remotes.get(name)
        if (!gitUrl) {
            console.error(`Remote "${name}" not found`)
            process.exit(2)
        }
        const urlToOpen = getBranchUrl(convertToHttpUrl(gitUrl), branch)
        await openUrl(urlToOpen)
        return
    }

    if (remotes.size > 1) {
        const { ans } = await prompt({
            type: 'select',
            name: 'ans',
            message: 'Pick a remote URL to open',
            choices: Array.from(remotes.entries()).map(([remoteName, gitUrl]) => ({
                title: `${remoteName} ${gitUrl}`,
                value: gitUrl,
            }))
        })

        const urlToOpen = getBranchUrl(convertToHttpUrl(ans), branch)
        await openUrl(urlToOpen)
    } else {
        const gitUrl = Array.from(remotes.values())[0]
        const urlToOpen = getBranchUrl(convertToHttpUrl(gitUrl), branch)
        await openUrl(urlToOpen)
    }
}

export default function setup(app: Command) {
    app.command('open')
        .argument('[name]', 'Name of the remote to open')
        .action(action)
        .description('Opens the remote repository URL in browser')
}