"""Bootstrap iTEST GitHub Project. Requires Python 3.9+ and authenticated gh CLI.
Run: python .github/scripts/setup-qa-project.py --apply
Without --apply, print intended changes without writing.
"""
import argparse
import json
import re
import subprocess
import sys

OWNER = "henruysun2511"
REPO = OWNER + "/itest_testing"
TITLE = "iTEST – Testing & QA"
MODULES = "ACC QST EXM SES REG ROM ATT MON RES NFR-SEC NFR-PERF".split()
LEVELS = "Unit Integration System Security Performance Regression".split()
SELECTS = {
    "Status": ["Todo", "In Progress", "In Review", "Retest", "Done"],
    # GitHub reserves the field name "Type" for its built-in issue type support.
    "Work Type": ["Testing Task", "Bug", "Environment"],
    "Module": MODULES,
    "Test Level": LEVELS,
    "Priority": ["Cao", "Trung bình", "Thấp"],
    "Severity": ["S1 - Blocker", "S2 - Critical", "S3 - Major", "S4 - Minor"],
}
TEXTS = ["Test Case IDs", "Requirement ID"]
LABELS = {
    "type:test-task": ("1D76DB", "Testing task"),
    "type:bug": ("D73A4A", "Confirmed product defect"),
    "type:environment": ("7057FF", "Test environment or tooling"),
    "severity:critical": ("B60205", "S1 or S2"),
    "severity:major": ("D93F0B", "S3"),
    "severity:minor": ("FBCA04", "S4"),
    "blocked": ("B60205", "Blocked work"),
    "needs-triage": ("FBCA04", "Needs triage"),
}
LABELS.update({"module:" + m.lower(): ("C5DEF5", m) for m in MODULES})
LABELS.update({"testing:" + l.lower(): ("BFDADC", l) for l in LEVELS})

def gh(*args, payload=None, parse=False):
    p = subprocess.run(["gh", *args], input=None if payload is None else json.dumps(payload, ensure_ascii=False),
                       encoding="utf-8", stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if p.returncode:
        raise RuntimeError("gh " + " ".join(args) + ": " + p.stderr.strip())
    return json.loads(p.stdout) if parse else p.stdout.strip()

def gql(query, **variables):
    out = gh("api", "graphql", "--input", "-", payload={"query": query, "variables": variables}, parse=True)
    if out.get("errors"):
        raise RuntimeError(str(out["errors"]))
    return out["data"]

def pages(query, extract, **variables):
    cursor = None
    while True:
        connection = extract(gql(query, cursor=cursor, **variables))
        yield from connection["nodes"]
        if not connection["pageInfo"]["hasNextPage"]:
            break
        cursor = connection["pageInfo"]["endCursor"]

def projects():
    return list(pages("""query($owner:String!,$cursor:String){
      user(login:$owner){projectsV2(first:100,after:$cursor){
        nodes{id number title closed public url} pageInfo{hasNextPage endCursor}}}}""",
        lambda d: d["user"]["projectsV2"], owner=OWNER))

def fields(pid):
    nodes = list(pages("""query($pid:ID!,$cursor:String){
      node(id:$pid){... on ProjectV2{fields(first:100,after:$cursor){
        nodes{... on ProjectV2Field{id name dataType}
        ... on ProjectV2SingleSelectField{id name dataType options{id name color description}}
        ... on ProjectV2IterationField{id name dataType}}
        pageInfo{hasNextPage endCursor}}}}}""", lambda d: d["node"]["fields"], pid=pid))
    return {f["name"]: f for f in nodes if f.get("name")}

def ensure_fields(pid, number):
    fs = fields(pid)
    for name, options in SELECTS.items():
        if name not in fs:
            gh("project", "field-create", str(number), "--owner", OWNER, "--name", name,
               "--data-type", "SINGLE_SELECT", "--single-select-options", ",".join(options))
        else:
            f = fs[name]
            if f.get("dataType") != "SINGLE_SELECT":
                raise RuntimeError("Existing field has unexpected type: " + name)
            existing = f["options"]
            missing = [v for v in options if v not in {o["name"] for o in existing}]
            if missing:
                # Retain IDs and all existing options; never replace existing assignments.
                values = [{**o, "description": o.get("description") or ""} for o in existing]
                values.extend({"name": v, "color": "GRAY", "description": ""} for v in missing)
                gql("""mutation($input:UpdateProjectV2FieldInput!){
                  updateProjectV2Field(input:$input){projectV2Field{... on ProjectV2SingleSelectField{id}}}}""",
                    input={"fieldId": f["id"], "singleSelectOptions": values})
    fs = fields(pid)
    for name in TEXTS:
        if name not in fs:
            gh("project", "field-create", str(number), "--owner", OWNER, "--name", name, "--data-type", "TEXT")
        elif fs[name].get("dataType") != "TEXT":
            raise RuntimeError("Existing field has unexpected type: " + name)
    return fields(pid)

def read_items(pid):
    nodes = pages("""query($pid:ID!,$cursor:String){
      node(id:$pid){... on ProjectV2{items(first:100,after:$cursor){
        nodes{id content{... on Issue{id}}}
        pageInfo{hasNextPage endCursor}}}}}""", lambda d: d["node"]["items"], pid=pid)
    return {n["content"]["id"]: n["id"] for n in nodes if n.get("content") and n["content"].get("id")}

def value_exists(item, name):
    d = gql("""query($item:ID!,$name:String!){node(id:$item){... on ProjectV2Item{
      fieldValueByName(name:$name){__typename
        ... on ProjectV2ItemFieldTextValue{text}
        ... on ProjectV2ItemFieldSingleSelectValue{optionId}}}}}""", item=item, name=name)
    v = d["node"]["fieldValueByName"]
    return bool(v and (v.get("text") or v.get("optionId")))

def fill(pid, item, fs, name, value):
    if not value or value_exists(item, name):
        return
    f = fs[name]
    if name in SELECTS:
        opt = next(o["id"] for o in f["options"] if o["name"] == value)
        val = {"singleSelectOptionId": opt}
    else:
        val = {"text": value}
    gql("""mutation($input:UpdateProjectV2ItemFieldValueInput!){
      updateProjectV2ItemFieldValue(input:$input){projectV2Item{id}}}""",
        input={"projectId": pid, "itemId": item, "fieldId": f["id"], "value": val})

def issue_data(i):
    body = i.get("body") or ""
    m = re.search(r"<!-- itest-qa:([^:]+):([^ ]+) -->", body)
    if i["number"] == 1 and i["title"].startswith("[ENV]"):
        return {"Work Type": "Environment"}, ["type:environment"]
    if not m:
        return None
    mod, level = m.groups()
    data = {"Work Type": "Testing Task"}
    labels = ["type:test-task"]
    if mod in MODULES:
        data["Module"] = mod
        labels.append("module:" + mod.lower())
    if level == "regression":
        level = "Regression"
    if level in LEVELS:
        data["Test Level"] = level
        labels.append("testing:" + level.lower())
    for field in TEXTS:
        line = re.search(r"^- " + re.escape(field) + r": (.+)$", body, re.M)
        if line:
            data[field] = line.group(1)
    return data, labels

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    login = gh("api", "user", "--jq", ".login")
    if login.lower() != OWNER.lower():
        raise RuntimeError("Use the intended account: " + OWNER)
    matches = [p for p in projects() if p["title"] == TITLE]
    if len(matches) > 1 or any(p["closed"] for p in matches):
        raise RuntimeError("Duplicate or closed project with this title; review before continuing.")
    issues = gh("issue", "list", "--repo", REPO, "--state", "all", "--limit", "1000",
                "--json", "id,number,title,body,state,labels,url", parse=True)
    tasks = [(i, issue_data(i)) for i in issues if issue_data(i) is not None]
    print("Project:", matches[0]["url"] if matches else TITLE + " (new)")
    print("Managed issues:", len(tasks), "| labels:", len(LABELS))
    if not args.apply:
        print("Preview only. Add --apply to make changes.")
        return
    if not matches:
        p = gh("project", "create", "--owner", OWNER, "--title", TITLE, "--format", "json", parse=True)
        pid, number = p["id"], p["number"]
        gql("""mutation($input:UpdateProjectV2Input!){updateProjectV2(input:$input){projectV2{id}}}""",
            input={"projectId": pid, "public": False})
    else:
        pid, number = matches[0]["id"], matches[0]["number"]
        if matches[0]["public"]:
            raise RuntimeError("Existing project is public; set it private manually before continuing.")
    fs = ensure_fields(pid, number)
    # Create labels only in the testing repo; never overwrite existing labels.
    existing_labels = {l["name"] for l in gh("label", "list", "--repo", REPO, "--limit", "1000",
                                            "--json", "name", parse=True)}
    for name, (color, desc) in LABELS.items():
        if name not in existing_labels:
            gh("label", "create", name, "--repo", REPO, "--color", color, "--description", desc)
    # Link only the three repositories belonging to iTEST. This can be unsupported
    # by some account configurations; the issues can still be added to the Project.
    for repo in (REPO, OWNER + "/itest", OWNER + "/itest_backend"):
        try:
            gh("project", "link", str(number), "--owner", OWNER, "--repo", repo)
        except RuntimeError as e:
            print("Repository link warning:", e, file=sys.stderr)
    items = read_items(pid)
    for i, (data, labels) in sorted(tasks, key=lambda t: t[0]["number"]):
        missing = [l for l in labels if l not in {x["name"] for x in i["labels"]}]
        if missing:
            gh("issue", "edit", str(i["number"]), "--repo", REPO, "--add-label", ",".join(missing))
        item = items.get(i["id"])
        if not item:
            result = gql("""mutation($input:AddProjectV2ItemByIdInput!){
              addProjectV2ItemById(input:$input){item{id}}}""",
                input={"projectId": pid, "contentId": i["id"]})
            item = result["addProjectV2ItemById"]["item"]["id"]
        data["Status"] = "Done" if i["state"] == "CLOSED" else "Todo"
        for name, value in data.items():
            fill(pid, item, fs, name, value)
        print("Configured issue", i["number"])
    print("Project:", "https://github.com/users/" + OWNER + "/projects/" + str(number))
    print("Review Board/Table views and workflow rules manually; no deadlines or assignees set.")

if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError, ValueError, KeyError) as exc:
        sys.exit(str(exc))
