# The walking service's image: OSRM's own image, pinned as router/osrm-image.txt pins it (a unit
# test holds the two the same), with the walk graph scripts/router/build-graph.sh made. The build
# context is ./graph (wrangler.jsonc).
FROM ghcr.io/project-osrm/osrm-backend:v26.11.0-debian@sha256:e1929ae2818226284d7ef007329098a30851c11528ab3712bc9c8d68da78278b
COPY . /data/
EXPOSE 5000
# WARNING and above only: osrm-routed prints no request, so no walk's ends (the plan, section 5).
CMD ["osrm-routed", "--algorithm", "mld", "--port", "5000", "--verbosity", "WARNING", "/data/graph.osrm"]
