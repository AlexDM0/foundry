(function () {
  'use strict';

  /* Every "::: widget" block of the markdown arrives as figure.widget with its items as JSON. */
  function itemsOf(widgetElement) {
    return JSON.parse(widgetElement.querySelector('.widget-items').textContent);
  }

  /* kind=selector: one button per "### item", and a panel that shows the chosen item's text. */
  function initialiseSelector(widgetElement) {
    const widgetItems = itemsOf(widgetElement);
    const widgetBody = widgetElement.querySelector('.widget-body');
    const optionRow = document.createElement('div');
    optionRow.className = 'selector-options';
    const detailPanel = document.createElement('div');
    detailPanel.className = 'selector-detail';
    detailPanel.setAttribute('aria-live', 'polite');
    const optionButtons = widgetItems.map((widgetItem, itemIndex) => {
      const optionButton = document.createElement('button');
      optionButton.type = 'button';
      optionButton.className = 'selector-option';
      optionButton.innerHTML = widgetItem.titleHtml;
      optionButton.dataset.line = widgetItem.line;
      optionButton.addEventListener('click', () => select(itemIndex));
      optionRow.append(optionButton);
      return optionButton;
    });
    function select(selectedIndex) {
      optionButtons.forEach((optionButton, buttonIndex) => optionButton.setAttribute('aria-pressed', String(buttonIndex === selectedIndex)));
      detailPanel.dataset.line = widgetItems[selectedIndex].line;
      detailPanel.innerHTML = widgetItems[selectedIndex].html;
    }
    widgetBody.append(optionRow, detailPanel);
    select(0);
  }

  /* kind=diagram: the parts of the SVG carry data-part; each "### item" names its part with @id. */
  function initialiseDiagram(widgetElement) {
    const widgetItems = itemsOf(widgetElement);
    const detailPanel = widgetElement.querySelector('.diagram-detail');
    const partElements = Array.from(widgetElement.querySelectorAll('[data-part]'));
    function select(partIdentifier) {
      const selectedItem = widgetItems.find((widgetItem) => widgetItem.metadata.id === partIdentifier);
      if (selectedItem === undefined) { return; }
      partElements.forEach((partElement) => partElement.classList.toggle('selected', partElement.dataset.part === partIdentifier));
      detailPanel.dataset.line = selectedItem.line;
      detailPanel.innerHTML = selectedItem.html;
    }
    partElements.forEach((partElement) => {
      const partItem = widgetItems.find((widgetItem) => widgetItem.metadata.id === partElement.dataset.part);
      if (partItem !== undefined) { partElement.dataset.line = partItem.line; }
      partElement.addEventListener('click', () => select(partElement.dataset.part));
      partElement.addEventListener('keydown', (keyEvent) => {
        if (keyEvent.key === 'Enter' || keyEvent.key === ' ') { keyEvent.preventDefault(); select(partElement.dataset.part); }
      });
    });
    select(widgetItems[1] === undefined ? widgetItems[0].metadata.id : widgetItems[1].metadata.id);
  }

  /* kind=steps: a numbered rail, the chosen step's title and text, and previous and next. */
  function initialiseSteps(widgetElement) {
    const widgetItems = itemsOf(widgetElement);
    const widgetBody = widgetElement.querySelector('.widget-body');
    const stepRail = document.createElement('div');
    stepRail.className = 'steps-rail';
    const detailPanel = document.createElement('div');
    detailPanel.className = 'steps-detail';
    detailPanel.setAttribute('aria-live', 'polite');
    const navigationRow = document.createElement('div');
    navigationRow.className = 'steps-navigation';
    const previousButton = document.createElement('button');
    previousButton.type = 'button';
    previousButton.textContent = 'Previous';
    const nextButton = document.createElement('button');
    nextButton.type = 'button';
    nextButton.textContent = 'Next';
    navigationRow.append(previousButton, nextButton);
    let selectedIndex = 0;
    const stepButtons = widgetItems.map((widgetItem, itemIndex) => {
      const stepButton = document.createElement('button');
      stepButton.type = 'button';
      stepButton.textContent = widgetItem.metadata.tag || String(itemIndex + 1);
      stepButton.title = widgetItem.title;
      stepButton.dataset.line = widgetItem.line;
      stepButton.addEventListener('click', () => select(itemIndex));
      stepRail.append(stepButton);
      return stepButton;
    });
    function select(newIndex) {
      selectedIndex = newIndex;
      stepButtons.forEach((stepButton, buttonIndex) => stepButton.setAttribute('aria-pressed', String(buttonIndex === selectedIndex)));
      const selectedItem = widgetItems[selectedIndex];
      detailPanel.dataset.line = selectedItem.line;
      detailPanel.innerHTML = '<h4>' + selectedItem.titleHtml + '</h4>' + selectedItem.html;
      previousButton.disabled = selectedIndex === 0;
      nextButton.disabled = selectedIndex === widgetItems.length - 1;
    }
    previousButton.addEventListener('click', () => select(Math.max(0, selectedIndex - 1)));
    nextButton.addEventListener('click', () => select(Math.min(widgetItems.length - 1, selectedIndex + 1)));
    widgetBody.append(stepRail, detailPanel, navigationRow);
    select(0);
  }

  const WIDGET_INITIALISERS = { selector: initialiseSelector, diagram: initialiseDiagram, steps: initialiseSteps };

  document.querySelectorAll('figure.widget').forEach((widgetElement) => {
    const initialise = WIDGET_INITIALISERS[widgetElement.dataset.widgetKind];
    if (initialise === undefined) { return; }
    try {
      initialise(widgetElement);
    } catch (error) {
      console.error(`The widget ${widgetElement.dataset.widget} failed to start`, error);
    }
  });
}());
