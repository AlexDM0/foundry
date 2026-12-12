(function () {
  'use strict';

  function createElement(tagName, properties, children) {
    const element = document.createElement(tagName);
    const { className, text, html, dataset, attributes, onClick } = properties ?? {};
    if (className !== undefined) { element.className = className; }
    if (text !== undefined) { element.textContent = text; }
    if (html !== undefined) { element.innerHTML = html; }
    Object.entries(dataset ?? {}).forEach(([key, value]) => { element.dataset[key] = value; });
    Object.entries(attributes ?? {}).forEach(([key, value]) => { element.setAttribute(key, value); });
    if (onClick !== undefined) { element.addEventListener('click', onClick); }
    (children ?? []).forEach((child) => { element.append(child); });
    return element;
  }

  function itemsOf(widgetElement) {
    return JSON.parse(widgetElement.querySelector('.widget-items').textContent);
  }

  function escapeText(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function inlineCode(text) {
    return escapeText(text).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function activateOnKeyboard(element, activate) {
    element.addEventListener('keydown', (keyboardEvent) => {
      if (keyboardEvent.key === 'Enter' || keyboardEvent.key === ' ') {
        keyboardEvent.preventDefault();
        activate();
      }
    });
  }

  /* Part diagram: every [data-part] opens the item with the same id; a mode button switches what the diagram shows. */

  function initialisePartDiagram(widgetElement) {
    const widgetItems = itemsOf(widgetElement);
    const itemsByIdentifier = new Map(widgetItems.map((widgetItem) => [widgetItem.metadata.id, widgetItem]));
    const diagramLayout = widgetElement.querySelector('.diagram-layout');
    const detailPanel = widgetElement.querySelector('[data-role="detail-panel"]');
    const partElements = [...widgetElement.querySelectorAll('[data-part]')];
    function show(itemIdentifier, kicker) {
      const shownItem = itemsByIdentifier.get(itemIdentifier);
      if (shownItem === undefined) { return; }
      partElements.forEach((partElement) => {
        partElement.classList.toggle('is-selected', partElement.dataset.part === itemIdentifier);
      });
      detailPanel.dataset.line = shownItem.line;
      detailPanel.innerHTML = `<p class="detail-panel-kicker">${kicker}</p><h4 class="detail-panel-title">${shownItem.titleHtml}</h4>${shownItem.html}`;
    }
    partElements.forEach((partElement) => {
      const partItem = itemsByIdentifier.get(partElement.dataset.part);
      partElement.setAttribute('tabindex', '0');
      partElement.setAttribute('role', 'button');
      partElement.setAttribute('aria-label', partItem === undefined ? partElement.dataset.part : partItem.title);
      const activate = () => show(partElement.dataset.part, 'Selected');
      partElement.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); activate(); });
      activateOnKeyboard(partElement, activate);
    });
    widgetElement.querySelectorAll('[data-mode-group]').forEach((modeGroup) => {
      const groupName = modeGroup.dataset.modeGroup;
      const modeButtons = [...modeGroup.querySelectorAll('[data-mode-value]')];
      const markPressed = () => modeButtons.forEach((modeButton) => {
        modeButton.setAttribute('aria-pressed', String(modeButton.dataset.modeValue === diagramLayout.dataset[groupName]));
      });
      modeButtons.forEach((modeButton) => {
        const modeItem = itemsByIdentifier.get(modeButton.dataset.modeItem);
        if (modeItem !== undefined) { modeButton.dataset.line = modeItem.line; }
        modeButton.addEventListener('click', () => {
          diagramLayout.dataset[groupName] = modeButton.dataset.modeValue;
          markPressed();
          show(modeButton.dataset.modeItem, 'Showing');
        });
      });
      markPressed();
    });
    show(widgetItems[0].metadata.id, 'Selected');
  }

  /* Stage road: the stages in order, each with the state it is in today. */

  function initialiseStageRoad(widgetElement) {
    const STATE_LABELS = { built: 'built', 'largely-built': 'largely built', 'partly-built': 'partly built', designed: 'designed, not built', researched: 'researched, not built', 'not-started': 'not started' };
    const stages = itemsOf(widgetElement);
    const widgetBody = widgetElement.querySelector('.widget-body');
    const track = createElement('div', { className: 'roadmap-track', attributes: { style: `grid-template-columns: repeat(${stages.length}, minmax(110px, 1fr))` } });
    const detailPanel = createElement('div', { className: 'detail-panel roadmap-detail', attributes: { 'aria-live': 'polite' } });
    const stageButtons = stages.map((stage, stageIndex) => {
      const stageButton = createElement('button', {
        className: `roadmap-stage stage-${stage.metadata.state}`,
        attributes: { type: 'button', 'aria-pressed': 'false' },
        dataset: { line: stage.line },
        onClick: () => select(stageIndex),
      }, [
        createElement('span', { className: 'roadmap-marker' }, [createElement('span', { text: stage.metadata.stage })]),
        createElement('span', { className: 'roadmap-stage-name', html: stage.titleHtml }),
        createElement('span', { className: 'roadmap-stage-note', text: STATE_LABELS[stage.metadata.state] ?? '' }),
      ]);
      track.append(stageButton);
      return stageButton;
    });
    function select(selectedIndex) {
      const stage = stages[selectedIndex];
      stageButtons.forEach((stageButton, buttonIndex) => stageButton.setAttribute('aria-pressed', String(buttonIndex === selectedIndex)));
      detailPanel.dataset.line = stage.line;
      detailPanel.innerHTML = [
        `<p class="detail-panel-kicker">Stage ${escapeText(stage.metadata.stage)} of ${stages.length}</p>`,
        `<h4 class="detail-panel-title">${stage.titleHtml}</h4>`,
        `<p class="roadmap-facts"><span class="pill pill-neutral">Concept: ${escapeText(stage.metadata.chapters ?? '')}</span><span class="pill">Foundry today: ${inlineCode(stage.metadata.today ?? '')}</span></p>`,
        stage.html,
      ].join('');
    }
    widgetBody.append(track, detailPanel);
    select(0);
  }

  /* Timeline: dated events on a proportional axis, ranges as bars, close events stacked in lanes. */

  function initialiseTimeline(widgetElement) {
    const KIND_LABELS = { milestone: 'Milestone', build: 'Build', research: 'Research' };
    const MILLISECONDS_PER_DAY = 86400000;
    const MINIMUM_LANE_GAP_PERCENT = 9;
    const events = itemsOf(widgetElement);
    const widgetBody = widgetElement.querySelector('.widget-body');
    const dayOf = (isoDate) => Date.parse(`${isoDate}T00:00:00Z`) / MILLISECONDS_PER_DAY;
    const firstDay = Math.min(...events.map((event) => dayOf(event.metadata.date)));
    const lastDay = Math.max(...events.map((event) => dayOf(event.metadata.end ?? event.metadata.date)));
    const percentOf = (day) => ((day - firstDay) / (lastDay - firstDay)) * 100;

    const laneEnds = [];
    const placedEvents = events.map((event) => {
      const startPercent = percentOf(dayOf(event.metadata.date));
      const endPercent = percentOf(dayOf(event.metadata.end ?? event.metadata.date));
      let lane = laneEnds.findIndex((laneEnd) => startPercent - laneEnd >= MINIMUM_LANE_GAP_PERCENT);
      if (lane === -1) { lane = laneEnds.length; laneEnds.push(0); }
      laneEnds[lane] = endPercent;
      return { event, startPercent, endPercent, lane };
    });

    const axis = createElement('div', { className: 'timeline-axis', attributes: { style: `--lane-count: ${laneEnds.length}` } });
    const monthFormatter = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });
    for (let monthStart = new Date(firstDay * MILLISECONDS_PER_DAY); ; ) {
      monthStart = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1));
      const monthPercent = percentOf(monthStart.getTime() / MILLISECONDS_PER_DAY);
      if (monthPercent > 100) { break; }
      axis.append(createElement('span', { className: 'timeline-month', text: monthFormatter.format(monthStart), attributes: { style: `left: ${monthPercent}%` } }));
    }

    const detailPanel = createElement('div', { className: 'detail-panel timeline-detail', attributes: { 'aria-live': 'polite' } });
    const eventButtons = placedEvents.map((placedEvent, eventIndex) => {
      const { event, startPercent, endPercent, lane } = placedEvent;
      const eventButton = createElement('button', {
        className: `timeline-event kind-${event.metadata.kind}`,
        attributes: {
          type: 'button',
          'aria-pressed': 'false',
          'aria-label': `${event.metadata.when}: ${event.title}`,
          style: `left: ${startPercent}%; width: max(14px, ${endPercent - startPercent}%); --lane: ${lane}`,
        },
        dataset: { line: event.line },
        onClick: () => select(eventIndex),
      });
      axis.append(eventButton);
      return eventButton;
    });

    const previousButton = createElement('button', { className: 'timeline-step', text: '← Earlier', attributes: { type: 'button' }, onClick: () => select(selectedIndex - 1) });
    const nextButton = createElement('button', { className: 'timeline-step', text: 'Later →', attributes: { type: 'button' }, onClick: () => select(selectedIndex + 1) });
    const legend = createElement('div', { className: 'timeline-legend' }, Object.entries(KIND_LABELS).map(([kind, label]) => (
      createElement('span', { className: `timeline-legend-item kind-${kind}`, text: label })
    )));
    const controls = createElement('div', { className: 'timeline-controls' }, [previousButton, legend, nextButton]);

    let selectedIndex = 0;
    function select(requestedIndex) {
      selectedIndex = Math.max(0, Math.min(events.length - 1, requestedIndex));
      const event = events[selectedIndex];
      eventButtons.forEach((eventButton, buttonIndex) => eventButton.setAttribute('aria-pressed', String(buttonIndex === selectedIndex)));
      previousButton.disabled = selectedIndex === 0;
      nextButton.disabled = selectedIndex === events.length - 1;
      detailPanel.dataset.line = event.line;
      detailPanel.innerHTML = [
        `<p class="detail-panel-kicker">${escapeText(event.metadata.when)} · ${escapeText(KIND_LABELS[event.metadata.kind] ?? '')}</p>`,
        `<h4 class="detail-panel-title">${event.titleHtml}</h4>`,
        event.html,
      ].join('');
    }
    widgetBody.append(axis, controls, detailPanel);
    select(0);
  }

  const ADDED_WIDGET_INITIALISERS = {
    'factory-parts': initialisePartDiagram,
    'foundry-target': initialisePartDiagram,
    'stage-road': initialiseStageRoad,
    timeline: initialiseTimeline,
  };

  document.querySelectorAll('figure.widget').forEach((widgetElement) => {
    const initialise = ADDED_WIDGET_INITIALISERS[widgetElement.dataset.widgetKind];
    if (initialise === undefined) { return; }
    try {
      initialise(widgetElement);
    } catch (error) {
      console.error(`The widget ${widgetElement.dataset.widget} failed to start`, error);
    }
  });
}());
