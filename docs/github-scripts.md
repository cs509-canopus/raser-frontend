# GitHub Scripts

GitHub scripts are scripts that automatically run when certain events occur on the
repository, mostly related to pull requests being opened/updated. All scripts are located
under the `.github` directory, and can also be viewed from the "Actions" tab on GitHub.

## PR checks

The **PR checks** script (`pr-checks.yml`) runs a series of tests whenever there a pull
request into `main` or `staging` is created, updated (pushed to), or reopened. It also
runs on branches that are part of stacks that end in `main` or `staging`. It has 3
jobs, `stack`, `static` and `test`.

The `stack` job simply checks if the current branch is being merged into `main` or
`staging` or that it is part of a stack that ends in `main` or `staging`.

The `static` job:
- Runs the type checker (`npm run build`)
- Runs the linter (`npm run lint:check`)
- Runs the formatter (`npm run format:check`)

The `test` job:
- Runs all tests (`npm run test`)

If there are any failures on any of the commands, then the workflows fails and the user
is discouraged from merging the branch. This script does not change any code, it just
checks it, so if there are errors, you need to fix them yourself and push to the branch
again.

## Delete old branches

The **Delete old branches** script (`delete-old-branches.yml`) deletes all development
branches that have been inactive for over 2 weeks and have been merged or closed already.
This script runs every day at 9am EST, and it can also be manually triggered from the
GitHub "Actions" page. It has a single job `delete` which is a shell script that deletes
inactive branches (satisfying the deletion criteria) using the `gh` CLI.

This script also has a dry run mode, which can be triggered from the GitHub "Actions"
page, which will branches to-be-deleted without actually deleting anything.

## Deploy to S3

The **Deploy to S3** script (`deploy-to-s3.yml`) deploys the website whenever a new
commit lands on `staging` or `main` (usually from merging a pull request). Commits to
`staging` are deployed to the `raser-cs509-canopus-staging` bucket, and commits to `main`
are deployed to the `raser-cs509-canopus-production` bucket. It has 2 jobs, `checks` and
`deploy`.

The `checks` job simply runs the _PR checks_ script to make sure all the code meets
standards before deploying.

The `deploy` job:
- Builds the website (`npm run build`), reusing the Next.js build cache from previous runs
- Uploads the built files in `out/` to the S3 bucket with the `aws` CLI, deleting files
  that are no longer part of the website
- Invalidates the CloudFront cache (`aws cloudfront create-invalidation`) so visitors get
  the new files right away

This script needs some setup on GitHub under Settings > Environments. Create a `staging`
and a `production` environment, and give each one:
- Variables `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_USER_POOL_ID` and
  `NEXT_PUBLIC_USER_POOL_CLIENT_ID`, which are built into the website
- Variable `CLOUDFRONT_DISTRIBUTION_ID`, the ID of the CloudFront distribution in front
  of that environment's bucket
- Optionally, a variable `AWS_REGION` (defaults to `us-east-1`)

On GitHub, create an environment variable `AWS_DEPLOY_ROLE_ARN` to store the IAM role ARN.
See Repo Settings > Secrets and Variables > Actions > Variables. 

